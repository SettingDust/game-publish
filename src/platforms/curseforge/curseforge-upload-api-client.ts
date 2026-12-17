import { GameVersionProvider } from "@/games";
import { MINECRAFT_VERSION_PROVIDER } from "@/games/minecraft";
import { retry, sleep } from "@/utils/async-utils";
import { isHttpError } from "@/utils/errors";
import { JavaVersion } from "@/utils/java";
import { Fetch, HttpRequest, createFetch, simpleCache, throwOnError } from "@/utils/net";
import { CurseForgeError, getInvalidProjectSlug, isCurseForgeError, isInvalidGameVersionIdCurseForgeError, isInvalidProjectSlugCurseForgeError } from "./curseforge-error";
import { CurseForgeFile, CurseForgeFileInit } from "./curseforge-file";
import { CURSEFORGE_GAME_VERSION_PLUGIN_NAME_COMPARER, CURSEFORGE_GAME_VERSION_SNAPSHOT_NAME_COMPARER, CURSEFORGE_LOADER_NAME_COMPARER, CurseForgeGameVersion, findCurseForgeGameVersionIdsByNames, formatCurseForgeGameVersion, formatCurseForgeGameVersionSnapshot } from "./curseforge-game-version";
import { CurseForgeGameVersionMap, createCurseForgeGameVersionMap } from "./curseforge-game-version-map";
import { BUKKIT_GAME_VERSION_TYPE, CurseForgeGameVersionType } from "./curseforge-game-version-type";
import { CurseForgeGameVersionUnion } from "./curseforge-game-version-union";
import { CurseForgeVersion, CurseForgeVersionInit, packCurseForgeVersionInit } from "./curseforge-version";

/**
 * The base URL for the CurseForge Upload API.
 */
export const CURSEFORGE_UPLOAD_API_URL = "https://minecraft.curseforge.com/api";

/**
 * Describes the configuration options for the CurseForge Upload API client.
 */
export interface CurseForgeUploadApiOptions {
    /**
     * The Fetch implementation used for making HTTP requests.
     */
    fetch?: Fetch;

    /**
     * The base URL for the CurseForge Upload API.
     *
     * Defaults to {@link CURSEFORGE_UPLOAD_API_URL}.
     */
    baseUrl?: string | URL;

    /**
     * The API token to be used for authentication with the CurseForge Upload API.
     */
    token?: string;

    /**
     * The game version provider.
     */
    gameVersionProvider?: GameVersionProvider;
}

/**
 * A client for interacting with the CurseForge Upload API.
 */
export class CurseForgeUploadApiClient {
    /**
     * The Fetch implementation used for making HTTP requests.
     */
    private readonly _fetch: Fetch;

    /**
     * The game version provider.
     */
    private readonly _gameVersionProvider: GameVersionProvider;

    /**
     * Creates a new {@link CurseForgeUploadApiClient} instance.
     *
     * @param options - The configuration options for the client.
     */
    constructor(options?: CurseForgeUploadApiOptions) {
        this._fetch = createFetch({
            handler: options?.fetch,
            baseUrl: options?.baseUrl || options?.fetch?.["baseUrl"] || CURSEFORGE_UPLOAD_API_URL,
            defaultHeaders: {
                "X-Api-Token": options?.token,
            },
        })
        .use(simpleCache())
        .use(throwOnError());

        this._gameVersionProvider = options?.gameVersionProvider || MINECRAFT_VERSION_PROVIDER;
    }

    /**
     * Fetches a list of game version types.
     *
     * @returns An array of game version types.
     */
    async getGameVersionTypes(): Promise<CurseForgeGameVersionType[]> {
        const response = await this._fetch("/game/version-types?cache=true");
        const gameVersionTypes = await response.json() as CurseForgeGameVersionType[];

        // Thank you CurseForge for not including Bukkit version type
        // in your API responses and then throwing errors when I don't use it myself!
        if (!gameVersionTypes.some(x => x.id === BUKKIT_GAME_VERSION_TYPE.id)) {
            gameVersionTypes.unshift(BUKKIT_GAME_VERSION_TYPE);
        }

        return gameVersionTypes;
    }

    /**
     * Fetches a list of game versions.
     *
     * @returns An array of game versions.
     */
    async getGameVersions(): Promise<CurseForgeGameVersion[]> {
        const response = await this._fetch("/game/versions?cache=true");
        return await response.json();
    }


    /**
     * Retrieves a map of game version categories.
     *
     * @returns A map of game version categories.
     */
    async getGameVersionMap(): Promise<CurseForgeGameVersionMap> {
        const versions = await this.getGameVersions();
        const types = await this.getGameVersionTypes();
        return createCurseForgeGameVersionMap(versions, types);
    }

    /**
     * Creates a new version.
     *
     * @param version - The version data.
     * @param onUploaded - Report each confirmed file in completion order.
     *
     * @returns The created version.
     */
    async createVersion(
        version: CurseForgeVersionInit,
        onUploaded?: (file: CurseForgeFile) => void,
    ): Promise<CurseForgeVersion> {
        const parent = version.parent_file_id;
        if (parent !== undefined && (!Number.isSafeInteger(parent) || parent <= 0)) {
            throw new Error("Invalid CurseForge parent file ID.");
        }
        const gameVersionIdVariants = parent === undefined ? await this.getGameVersionIdVariants(version) : [[]];
        const files = (version.files || []).map(file => ({ file, isServerPack: false }))
            .concat((version.server_files || []).map(file => ({ file, isServerPack: true })));

        const upload = ({ file, isServerPack }: typeof files[number], primaryId?: number) => {
            const fileData: CurseForgeFileInit = {
                version: isServerPack ? { ...version, name: undefined, is_server_pack: true } : version,
                file,
                game_versions: gameVersionIdVariants,
                version_id: primaryId,
            };
            let parentRetries = 0;

            return retry(
                () => this.uploadFile(fileData),
                { onError: error => tryHandleUploadError(error, fileData, async () => {
                    if (parent !== undefined || primaryId === undefined || parentRetries >= 2) {
                        return false;
                    }
                    await sleep(1000 * ++parentRetries);
                    return true;
                }) }
            );
        };

        if (parent === undefined && !version.files?.length) {
            throw new Error("A CurseForge primary file is required.");
        }
        const primary = parent === undefined ? await upload(files[0]) : undefined;
        const primaryId = primary?.id ?? parent;
        const confirmed = primary ? [primary] : [];
        if (primary) {
            onUploaded?.(primary);
        }

        const attachments = primary ? files.slice(1) : files;
        const ids = new Set([primaryId]);
        const results = await Promise.allSettled(attachments.map(async attachment => {
            const file = await upload(attachment, primaryId);
            if (ids.has(file.id)) {
                throw new Error(`Duplicate CurseForge file ID ${file.id}.`);
            }
            ids.add(file.id);
            onUploaded?.(file);
            return file;
        }));

        // Drain every request before reporting failure; never let outer retries replay the batch.
        const failures: string[] = [];
        results.forEach((result, index) => {
            if (result.status === "fulfilled") {
                confirmed.push(result.value);
            } else {
                const { file } = attachments[index];
                failures.push(`${typeof file === "string" ? file : file.name}: ${result.reason}`);
            }
        });
        if (failures.length) {
            throw new Error(`Partial CurseForge upload (parent ${primaryId}). ${confirmed.length}/${files.length} confirmed uploads. Failed: ${failures.join("; ")}`);
        }
        return { id: primaryId, project_id: version.project_id, name: primary?.name ?? version.name, files: confirmed };
    }

    /**
     * Uploads a new file to CurseForge.
     *
     * @param file - The file data to upload.
     *
     * @returns The uploaded file data.
     */
    private async uploadFile(file: CurseForgeFileInit): Promise<CurseForgeFile> {
        const projectId = file.version.project_id;
        const form = packCurseForgeVersionInit(file.version, file.game_versions[0], file.file, file.version_id);

        const response = await this._fetch(`/projects/${projectId}/upload-file`, HttpRequest.post().with(form));
        const id = (await response.json() as CurseForgeFile).id;
        if (!Number.isSafeInteger(id) || id <= 0) {
            throw new Error("CurseForge returned no valid file ID. Check the project before retrying.");
        }
        return {
            id,
            name: form.metadata.displayName || form.file.name,
            url: `https://www.curseforge.com/api/v1/mods/${projectId}/files/${id}/download`,
            project_id: projectId,
            version_id: file.version_id || id,
        };
    }

    /**
     * Deletes the specified file from a CurseForge project.
     *
     * @remarks
     *
     * This is a best-effort operation: CurseForge does not guarantee that
     * deletion is available for every file or token, so failures should be
     * treated as warnings rather than fatal errors.
     *
     * @param projectId - The identifier of the project the file belongs to.
     * @param fileId - The identifier of the file to delete.
     *
     * @returns `true` if the file was deleted successfully, `false` otherwise.
     */
    async deleteFile(projectId: number, fileId: number): Promise<boolean> {
        try {
            const response = await this._fetch(`/projects/${projectId}/files/${fileId}`, HttpRequest.delete());
            return response.ok;
        } catch (e) {
            if (isHttpError(e)) {
                return false;
            }
            throw e;
        }
    }

    /**
     * Retrieves an array of game version ID variants, based on the provided game version union.
     *
     * @param gameVersionUnion - The game version union to use for finding ID variants.
     *
     * @returns An array of suitable game version IDs.
     */
    private async getGameVersionIdVariants(gameVersionUnion: CurseForgeGameVersionUnion): Promise<number[][]> {
        const loaders = gameVersionUnion.loaders || [];
        const environments = gameVersionUnion.environments || [];
        const javaVersions = gameVersionUnion.java_versions || [];
        const gameVersions = gameVersionUnion.game_versions?.length ? await this._gameVersionProvider(gameVersionUnion.game_versions) : [];

        const map = await this.getGameVersionMap();

        const javaVersionNames = javaVersions.map(x => JavaVersion.of(x).name);
        const gameVersionNames = gameVersions.map(x => formatCurseForgeGameVersionSnapshot(x));
        const pluginGameVersionNames = gameVersions.map(x => formatCurseForgeGameVersion(x));

        // gameVersions for mods
        const gameVersionIds = findCurseForgeGameVersionIdsByNames(map.game_versions, gameVersionNames, undefined, CURSEFORGE_GAME_VERSION_SNAPSHOT_NAME_COMPARER);
        const loaderIds = findCurseForgeGameVersionIdsByNames(map.loaders, loaders, undefined, CURSEFORGE_LOADER_NAME_COMPARER);
        const environmentIds = findCurseForgeGameVersionIdsByNames(map.environments, environments);
        const javaIds = findCurseForgeGameVersionIdsByNames(map.java_versions, javaVersionNames);

        // gameVersions for plugins
        const pluginGameVersionIds = findCurseForgeGameVersionIdsByNames(map.game_versions_for_plugins, pluginGameVersionNames, undefined, CURSEFORGE_GAME_VERSION_PLUGIN_NAME_COMPARER);

        // gameVersions for addons
        const addonGameVersionIds = findCurseForgeGameVersionIdsByNames(map.game_versions_for_addons, pluginGameVersionNames, undefined, CURSEFORGE_GAME_VERSION_PLUGIN_NAME_COMPARER);

        const idVariants = [
            // These ids are used by: `Mods`.
            //
            // This is the most common project type out there, so we try these ids first.
            loaderIds.length ? gameVersionIds.concat(loaderIds, environmentIds, javaIds) : gameVersionIds,

            // These ids are used by: `Bukkit Plugins`.
            //
            // While there's only one category that uses this type of ids,
            // it's safe to say that users of `game-publish` are most likely
            // to publish plugins with it, rather than addons.
            pluginGameVersionIds,

            // These ids are used by: `Modpacks`, `Customization`,
            // `Resource Packs`, and `Worlds`.
            //
            // The same ids as for `Mods`, but without loaders, because
            // those are not supported for any other project type.
            loaderIds.length ? gameVersionIds : [],

            // These ids are used by: `Addons`.
            addonGameVersionIds,
        ];

        // If mod loaders were found, we most likely deal with a mod, leave everything as is.
        // Otherwise, we most likely deal with a plugin, so it's a good idea to swap these variants.
        if (!loaderIds.length) {
            [idVariants[0], idVariants[1]] = [idVariants[1], idVariants[0]];
        }

        // There's no need in empty variants, unless there are no other options.
        const nonEmptyIdVariants = idVariants.filter(x => x.length);
        return nonEmptyIdVariants.length ? nonEmptyIdVariants : [[]];
    }
}

/**
 * Attempts to handle upload errors that may occur when creating a version file.
 *
 * @param error - The error to handle.
 * @param file - The file data associated with the error.
 *
 * @returns A boolean indicating if the error was handled.
 */
async function tryHandleUploadError(error: Error, file: CurseForgeFileInit, onInvalidParent: () => Promise<boolean>): Promise<boolean> {
    if (!isHttpError(error)) {
        return false;
    }

    const errorObject = await error.response.json().catch(() => undefined);
    if (!isCurseForgeError(errorObject)) {
        return false;
    }

    if (error.response.status === 400 && errorObject.errorCode === 1012) {
        return onInvalidParent();
    }

    if (isInvalidProjectSlugCurseForgeError(errorObject)) {
        return handleInvalidProjectSlugCurseForgeError(file, errorObject);
    }

    if (isInvalidGameVersionIdCurseForgeError(errorObject)) {
        return handleInvalidGameVersionIdCurseForgeError(file);
    }

    return false;
}

/**
 * Handles errors related to an invalid project slug in the CurseForge version file.
 *
 * @param file - The file data associated with the error.
 * @param error - The `CurseForgeError` containing the invalid project slug error.
 *
 * @returns A boolean indicating if the error was handled.
 */
function handleInvalidProjectSlugCurseForgeError(file: CurseForgeFileInit, error: CurseForgeError): boolean {
    const invalidSlug = getInvalidProjectSlug(error) || "";
    const oldDependencies = file.version.dependencies;

    file.version = { ...file.version };
    file.version.dependencies = file.version.dependencies?.filter(x => x.slug !== invalidSlug);

    return oldDependencies?.length !== file.version.dependencies?.length;
}

/**
 * Handles errors related to an invalid game version ID in the CurseForge version file.
 *
 * @param file - The file data associated with the error.
 *
 * @returns A boolean indicating if the error was handled.
 */
function handleInvalidGameVersionIdCurseForgeError(file: CurseForgeFileInit): boolean {
    file.version = { ...file.version };
    file.game_versions = [...(file.game_versions || [])];
    file.game_versions.shift();
    return true;
}
