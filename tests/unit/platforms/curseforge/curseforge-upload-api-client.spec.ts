import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import mockFs from "mock-fs";
import { createFakeFetch } from "../../../utils/fetch-utils";
import { FormData } from "@/utils/net/form-data";
import { HttpResponse } from "@/utils/net/http-response";
import { CurseForgeDependencyType } from "@/platforms/curseforge/curseforge-dependency-type";
import { CurseForgeVersionInitMetadata } from "@/platforms/curseforge/curseforge-version";
import { CURSEFORGE_UPLOAD_API_URL, CurseForgeUploadApiClient } from "@/platforms/curseforge/curseforge-upload-api-client";

const FILES = Object.freeze([
    "fabric.mod.json",
    "mods.toml",
    "quilt.mod.json",
    "server-pack",
]) as string[];

const DB = Object.freeze({
    versionTypes: Object.freeze(JSON.parse(
        readFileSync(resolve(__dirname, "../../../content/curseforge/version-types.json"), "utf8")
    )),

    versions: Object.freeze(JSON.parse(
        readFileSync(resolve(__dirname, "../../../content/curseforge/versions.json"), "utf8")
    )),

    projects: Object.freeze([
        {
            id: 1,
            slug: "mod",

            // 1.19, Fabric, Java 17
            game_versions: [9186, 7499, 8326],
        },

        {
            id: 2,
            slug: "plugin",

            // 1.19+Bukkit
            game_versions: [9190],
        },

        {
            id: 4,
            slug: "resource-pack",

            // 1.19
            game_versions: [9186],
        },

        {
            id: 5,
            slug: "addon",

            // 1.19+Addon
            game_versions: [9189],
        },
    ]),

    files: Object.freeze([
        {
            id: 1,
            name: "Mod v1.0.0",
            project_id: 1,
            url: "https://www.curseforge.com/api/v1/mods/1/files/1/download",
            version_id: 1,
        },
        {
            id: 2,
            name: "mods.toml",
            project_id: 1,
            url: "https://www.curseforge.com/api/v1/mods/1/files/2/download",
            version_id: 1,
        },
        {
            id: 3,
            name: "quilt.mod.json",
            project_id: 1,
            url: "https://www.curseforge.com/api/v1/mods/1/files/3/download",
            version_id: 1,
        },

        {
            id: 4,
            name: "Plugin v1.0.0",
            project_id: 2,
            url: "https://www.curseforge.com/api/v1/mods/2/files/4/download",
            version_id: 4,
        },

        {
            id: 5,
            name: "Resource Pack v1.0.0",
            project_id: 4,
            url: "https://www.curseforge.com/api/v1/mods/4/files/5/download",
            version_id: 5,
        },

        {
            id: 6,
            name: "Addon v1.0.0",
            project_id: 5,
            url: "https://www.curseforge.com/api/v1/mods/5/files/6/download",
            version_id: 6,
        },

        {
            id: 7,
            name: "server-pack",
            project_id: 1,
            url: "https://www.curseforge.com/api/v1/mods/1/files/7/download",
            version_id: 1,
        },
    ]),
});

const CURSEFORGE_FETCH = createFakeFetch({
    baseUrl: CURSEFORGE_UPLOAD_API_URL,
    requiredHeaders: ["X-Api-Token"],

    GET: {
        "^\\/game\\/version-types": () => DB.versionTypes,

        "^\\/game\\/versions": () => DB.versions,
    },

    POST: {
        "^\\/projects\\/(\\d+)\\/upload-file": ([id], { body }) => {
            const project = DB.projects.find(x => x.id === +id);
            if (!project) {
                return HttpResponse.json({ errorCode: 404, errorMessage: `Project not found: '${id}'` }, { status: 404 });
            }

            const formData = body as FormData;
            const fileName = formData.get("file")?.["name"] as string;
            const metadata = JSON.parse(formData.get("metadata") as string) as CurseForgeVersionInitMetadata;
            UPLOADED_METADATA.push(metadata);
            const dependencies = metadata.relations?.projects?.map(x => x.slug) || [];
            const unknownDependency = dependencies.find(x => !DB.projects.find(y => x === y.slug));
            const unknownGameVersion = metadata.gameVersions?.find(x => !project.game_versions.includes(x));

            if (metadata.relations && !dependencies.length || metadata.parentFileID && dependencies.length) {
                return HttpResponse.json({ errorCode: 400, errorMessage: "We don't know how to parse an empty array, so just like fuck you, lmao" }, { status: 400 });
            }

            if (!!metadata.gameVersions?.length === !!metadata.parentFileID) {
                return HttpResponse.json({ errorCode: 400, errorMessage: "At least one game version is required" }, { status: 400 });
            }

            if (unknownGameVersion) {
                return HttpResponse.json({ errorCode: 1009, errorMessage: `Invalid game version: '${unknownGameVersion}'` }, { status: 400 });
            }

            if (unknownDependency) {
                return HttpResponse.json({ errorCode: 1018, errorMessage: `Invalid slug in project relations: '${unknownDependency}'` }, { status: 400 });
            }

            const uploadedFile = DB.files.find(x => x.project_id === project.id && [fileName, metadata.displayName].includes(x.name));
            expect(uploadedFile).toBeDefined();

            return HttpResponse.json(uploadedFile, { status: 200 });
        },
    },

    DELETE: {
        "^\\/projects\\/(\\d+)\\/files\\/([\\d-]+)": ([projectId, fileId]) => {
            const file = DB.files.find(x => x.id === +fileId && x.project_id === +projectId);

            return file ? HttpResponse.text("Success", { status: 200 }) : HttpResponse.json({ errorCode: 404, errorMessage: `File not found: '${fileId}'` }, { status: 404 });
        },
    },
});

let UPLOADED_METADATA = [] as CurseForgeVersionInitMetadata[];

beforeEach(() => {
    const fakeFiles = FILES.reduce((a, b) => ({ ...a, [b]: "" }), {});

    UPLOADED_METADATA = [];
    mockFs(fakeFiles);
});

afterEach(() => {
    mockFs.restore();
});

describe("CurseForgeUploadApiClient", () => {
    describe("getGameVersionTypes", () => {
        test("returns game version types", async () => {
            const api = new CurseForgeUploadApiClient({ fetch: CURSEFORGE_FETCH, token: "token" });

            const versionTypes = await api.getGameVersionTypes();

            expect(versionTypes?.length).toBeGreaterThan(0);
            for (const versionType of versionTypes) {
                expect(versionType).toHaveProperty("id");
                expect(versionType).toHaveProperty("name");
                expect(versionType).toHaveProperty("slug");
            }
        });

        test("returned game version types contain one representing Bukkit plugins", async () => {
            const api = new CurseForgeUploadApiClient({ fetch: CURSEFORGE_FETCH, token: "token" });

            const versionTypes = await api.getGameVersionTypes();

            expect(versionTypes).toContainEqual({
                id: 1,
                slug: "bukkit",
                name: "Bukkit",
            });
        });
    });

    describe("getGameVersions", () => {
        test("returns game versions", async () => {
            const api = new CurseForgeUploadApiClient({ fetch: CURSEFORGE_FETCH, token: "token" });

            const versions = await api.getGameVersions();

            expect(versions?.length).toBeGreaterThan(0);
            for (const version of versions) {
                expect(version).toHaveProperty("id");
                expect(version).toHaveProperty("gameVersionTypeID");
                expect(version).toHaveProperty("name");
                expect(version).toHaveProperty("slug");
            }
        });
    });

    describe("getGameVersionMap", () => {
        test("returns game version map", async () => {
            const api = new CurseForgeUploadApiClient({ fetch: CURSEFORGE_FETCH, token: "token" });

            const map = await api.getGameVersionMap();

            expect(map.environments?.length).toBeGreaterThan(0);
            expect(map.game_versions?.length).toBeGreaterThan(0);
            expect(map.game_versions_for_addons?.length).toBeGreaterThan(0);
            expect(map.game_versions_for_plugins?.length).toBeGreaterThan(0);
            expect(map.java_versions?.length).toBeGreaterThan(0);
            expect(map.loaders?.length).toBeGreaterThan(0);
        });
    });

    describe("createVersion", () => {
        test("starts all nine attachments before any completes and reports them in input order", async () => {
            const pending: (() => void)[] = [];
            const progress = jest.fn();
            const files = ["main.jar", ...Array.from({ length: 9 }, (_, i) => `attachment-${i}.jar`)];
            for (const file of files) {
                writeFileSync(file, file);
            }
            const metadata: CurseForgeVersionInitMetadata[] = [];
            const api = new CurseForgeUploadApiClient({
                token: "token",
                fetch: (url, request) => {
                    if (!String(url).endsWith("/upload-file")) {
                        return CURSEFORGE_FETCH(url, request);
                    }
                    const form = request.body as FormData;
                    metadata.push(JSON.parse(form.get("metadata") as string));
                    const id = 100 + metadata.length;
                    if (id === 101) {
                        return Promise.resolve(HttpResponse.json({ id }));
                    }
                    return new Promise<HttpResponse>(resolveUpload => {
                        pending.push(() => resolveUpload(HttpResponse.json({ id })));
                        if (pending.length === 9) {
                            setImmediate(() => pending.reverse().forEach(finish => finish()));
                        }
                    });
                },
            });
            const report = await api.createVersion({ project_id: 1, game_versions: ["1.19"], loaders: ["fabric"], files }, progress);
            expect(progress.mock.calls.map(([file]) => file.id)).toEqual([101, 110, 109, 108, 107, 106, 105, 104, 103, 102]);
            expect(report.files.map(file => file.name)).toEqual(files);
            expect(metadata.map(item => item.parentFileID)).toEqual([undefined, ...Array(9).fill(101)]);
            expect(metadata.slice(1).every(item => !item.gameVersions && !item.relations)).toBe(true);
        });

        test.each([1, 3])("requires all files after %i attachment parent rejections without replaying the main", async failures => {
            const progress = jest.fn();
            let calls = 0;
            let rejected = 0;
            const api = new CurseForgeUploadApiClient({
                token: "token",
                fetch: (url, request) => {
                    if (!String(url).endsWith("/upload-file")) {
                        return CURSEFORGE_FETCH(url, request);
                    }
                    ++calls;
                    const form = request.body as FormData;
                    if (form.get("file")?.["name"] === FILES[1] && rejected++ < failures) {
                        return Promise.resolve(HttpResponse.json({ errorCode: 1012, errorMessage: "Invalid parentFileID" }, { status: 400 }));
                    }
                    return CURSEFORGE_FETCH(url, request);
                },
            });
            const result = api.createVersion({
                project_id: 1, name: DB.files[0].name, game_versions: ["1.19"], loaders: ["fabric"], files: FILES.slice(0, 3),
            }, progress);
            if (failures === 3) {
                await expect(result).rejects.toThrow("Partial CurseForge upload (parent 1). 2/3 confirmed uploads. Failed: mods.toml");
                expect(progress.mock.calls.map(([file]) => file.id)).toEqual([1, 3]);
            } else {
                const report = await result;
                expect(report.files.map(file => file.id)).toEqual([1, 2, 3]);
            }
            expect(calls).toBe(3 + Math.min(failures, 2));
            expect(UPLOADED_METADATA.map(file => file.parentFileID)).toEqual(failures === 1 ? [undefined, 1, 1] : [undefined, 1]);
        }, 10000);

        test("preserves the confirmed main ID and stops batch retry on attachment failure", async () => {
            const failure = Object.assign(new Error("attachment unavailable"), { isSoft: true });
            const upload = jest.fn().mockResolvedValueOnce(HttpResponse.json(DB.files[0])).mockRejectedValue(failure);
            const api = new CurseForgeUploadApiClient({
                token: "token",
                fetch: (url, request) => String(url).endsWith("/upload-file") ? upload() : CURSEFORGE_FETCH(url, request),
            });
            const progress = jest.fn();
            const result = api.createVersion({ project_id: 1, files: FILES.slice(0, 3) }, progress);
            await expect(result).rejects.toThrow("Partial CurseForge upload (parent 1)");
            await expect(result).rejects.not.toHaveProperty("isSoft", true);
            expect(progress).toHaveBeenCalledTimes(1);
            expect(progress.mock.calls[0][0]).toMatchObject({ id: 1, project_id: 1, name: FILES[0] });
            expect(upload).toHaveBeenCalledTimes(3);
            await expect(result).rejects.toThrow(/mods.toml.*quilt.mod.json/);
        });

        test.each([1, 2])("rejects an attachment reusing file ID %i", async id => {
            const upload = jest.fn().mockResolvedValueOnce(HttpResponse.json({ id: 2 })).mockResolvedValueOnce(HttpResponse.json({ id }));
            const api = new CurseForgeUploadApiClient({ fetch: upload, token: "token" });
            await expect(api.createVersion({ project_id: 1, parent_file_id: 1, files: FILES.slice(1, 3) }))
                .rejects.toThrow(`Duplicate CurseForge file ID ${id}`);
        });

        test("attaches every selected file to the existing primary without uploading it", async () => {
            const api = new CurseForgeUploadApiClient({ fetch: CURSEFORGE_FETCH, token: "token" });
            const progress = jest.fn();
            const report = await api.createVersion({
                project_id: 1, parent_file_id: 1, files: FILES.slice(1, 3),
            }, progress);

            expect(UPLOADED_METADATA.map(x => x.parentFileID)).toEqual([1, 1]);
            expect(UPLOADED_METADATA.every(x => !x.gameVersions && !x.relations)).toBe(true);
            expect(report.id).toBe(1);
            expect(report.files.map(x => x.id)).toEqual([2, 3]);
            expect(progress.mock.calls.map(([file]) => file.id)).toEqual([2, 3]);
        });

        test.each([0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1])("rejects invalid parent %s before upload", async parent => {
            const api = new CurseForgeUploadApiClient({ fetch: CURSEFORGE_FETCH, token: "token" });
            await expect(api.createVersion({ project_id: 1, parent_file_id: parent, files: FILES.slice(1) }))
                .rejects.toThrow("Invalid CurseForge parent file ID");
            expect(UPLOADED_METADATA).toHaveLength(0);
        });

        test("creates a new mod version", async () => {
            const api = new CurseForgeUploadApiClient({ fetch: CURSEFORGE_FETCH, token: "token" });

            const expectedVersionId = 1;
            const projectId = 1;
            const name = "Mod v1.0.0";
            const fileCount = 1;

            const version = await api.createVersion({
                project_id: projectId,
                files: FILES.slice(0, fileCount),
                name,
                game_versions: ["1.19"],
                loaders: ["fabric"],
                java_versions: ["Java 17"],
            });

            expect(version).toEqual({
                id: expectedVersionId,
                project_id: projectId,
                name,
                files: DB.files.filter(x => x.project_id === projectId).slice(0, fileCount),
            });
        });

        test("creates a new plugin version", async () => {
            const api = new CurseForgeUploadApiClient({ fetch: CURSEFORGE_FETCH, token: "token" });

            const expectedVersionId = 4;
            const projectId = 2;
            const name = "Plugin v1.0.0";
            const fileCount = 1;

            const version = await api.createVersion({
                project_id: projectId,
                files: FILES.slice(0, fileCount),
                name,
                game_versions: ["1.19"],
                loaders: ["fabric"],
                java_versions: ["Java 17"],
            });

            expect(version).toEqual({
                id: expectedVersionId,
                project_id: projectId,
                name,
                files: DB.files.filter(x => x.project_id === projectId).slice(0, fileCount),
            });
        });

        test("creates a new resource pack version", async () => {
            const api = new CurseForgeUploadApiClient({ fetch: CURSEFORGE_FETCH, token: "token" });

            const expectedVersionId = 5;
            const projectId = 4;
            const name = "Resource Pack v1.0.0";
            const fileCount = 1;

            const version = await api.createVersion({
                project_id: projectId,
                files: FILES.slice(0, fileCount),
                name,
                game_versions: ["1.19"],
                loaders: ["fabric"],
                java_versions: ["Java 17"],
            });

            expect(version).toEqual({
                id: expectedVersionId,
                project_id: projectId,
                name,
                files: DB.files.filter(x => x.project_id === projectId).slice(0, fileCount),
            });
        });

        test("creates a new addon version", async () => {
            const api = new CurseForgeUploadApiClient({ fetch: CURSEFORGE_FETCH, token: "token" });

            const expectedVersionId = 6;
            const projectId = 5;
            const name = "Addon v1.0.0";
            const fileCount = 1;

            const version = await api.createVersion({
                project_id: projectId,
                files: FILES.slice(0, fileCount),
                name,
                game_versions: ["1.19"],
                loaders: ["fabric"],
                java_versions: ["Java 17"],
            });

            expect(version).toEqual({
                id: expectedVersionId,
                project_id: projectId,
                name,
                files: DB.files.filter(x => x.project_id === projectId).slice(0, fileCount),
            });
        });

        test("creates a new version with multiple files", async () => {
            const api = new CurseForgeUploadApiClient({ fetch: CURSEFORGE_FETCH, token: "token" });

            const expectedVersionId = 1;
            const projectId = 1;
            const name = "Mod v1.0.0";
            const fileCount = 3;

            const version = await api.createVersion({
                project_id: projectId,
                files: FILES.slice(0, fileCount),
                name,
                game_versions: ["1.19"],
                loaders: ["fabric"],
                java_versions: ["Java 17"],
            });

            expect(version).toEqual({
                id: expectedVersionId,
                project_id: projectId,
                name,
                files: DB.files.filter(x => x.project_id === projectId).slice(0, fileCount),
            });
        });

        test("creates a new version with server pack files", async () => {
            const api = new CurseForgeUploadApiClient({ fetch: CURSEFORGE_FETCH, token: "token" });

            const expectedVersionId = 1;
            const projectId = 1;
            const name = "Mod v1.0.0";
            const fileCount = 1;

            const version = await api.createVersion({
                project_id: projectId,
                files: FILES.slice(0, fileCount),
                server_files: ["server-pack"],
                server_name: "Mod Server Pack v1.0.0",
                name,
                game_versions: ["1.19"],
                loaders: ["fabric"],
                java_versions: ["Java 17"],
            });

            expect(version).toEqual({
                id: expectedVersionId,
                project_id: projectId,
                name,
                files: DB.files.filter(x => x.project_id === projectId).slice(0, fileCount)
                    .concat({ ...DB.files.find(x => x.id === 7), name: "Mod Server Pack v1.0.0" }),
            });

            expect(UPLOADED_METADATA).toHaveLength(2);

            const primaryMetadata = UPLOADED_METADATA[0];
            expect(primaryMetadata.isServerPack).toBeUndefined();
            expect(primaryMetadata.parentFileID).toBeUndefined();
            expect(primaryMetadata.displayName).toBe(name);
            expect(primaryMetadata.gameVersions?.length).toBeGreaterThan(0);

            const serverMetadata = UPLOADED_METADATA[1];
            expect(serverMetadata.isServerPack).toBe(true);
            expect(serverMetadata.parentFileID).toBe(expectedVersionId);
            expect(serverMetadata.displayName).toBe("Mod Server Pack v1.0.0");
            expect(serverMetadata.gameVersions).toBeUndefined();
        });

        test("creates a new version with dependencies", async () => {
            const api = new CurseForgeUploadApiClient({ fetch: CURSEFORGE_FETCH, token: "token" });

            const expectedVersionId = 1;
            const projectId = 1;
            const name = "Mod v1.0.0";
            const fileCount = 3;

            const version = await api.createVersion({
                project_id: projectId,
                files: FILES.slice(0, fileCount),
                name,
                game_versions: ["1.19"],
                loaders: ["fabric"],
                java_versions: ["Java 17"],
                dependencies: [
                    { slug: "addon", type: CurseForgeDependencyType.OPTIONAL_DEPENDENCY },
                    { slug: "resource-pack", type: CurseForgeDependencyType.REQUIRED_DEPENDENCY },
                    { slug: "plugin", type: CurseForgeDependencyType.EMBEDDED_LIBRARY },
                ],
            });

            expect(version).toEqual({
                id: expectedVersionId,
                project_id: projectId,
                name,
                files: DB.files.filter(x => x.project_id === projectId).slice(0, fileCount),
            });
        });

        test("creates a new version while filtering out invalid dependencies", async () => {
            const api = new CurseForgeUploadApiClient({ fetch: CURSEFORGE_FETCH, token: "token" });

            const expectedVersionId = 1;
            const projectId = 1;
            const name = "Mod v1.0.0";
            const fileCount = 3;

            const version = await api.createVersion({
                project_id: projectId,
                files: FILES.slice(0, fileCount),
                name,
                game_versions: ["1.19"],
                loaders: ["fabric"],
                java_versions: ["Java 17"],
                dependencies: [
                    { slug: "addon", type: CurseForgeDependencyType.OPTIONAL_DEPENDENCY },
                    { slug: "addon-1", type: CurseForgeDependencyType.OPTIONAL_DEPENDENCY },
                    { slug: "resource-pack", type: CurseForgeDependencyType.REQUIRED_DEPENDENCY },
                    { slug: "plugin", type: CurseForgeDependencyType.EMBEDDED_LIBRARY },
                    { slug: "plugin-1", type: CurseForgeDependencyType.EMBEDDED_LIBRARY },
                ],
            });

            expect(version).toEqual({
                id: expectedVersionId,
                project_id: projectId,
                name,
                files: DB.files.filter(x => x.project_id === projectId).slice(0, fileCount),
            });
        });
    });

    describe("deleteFile", () => {
        test("returns true if the specified file was successfully deleted", async () => {
            const api = new CurseForgeUploadApiClient({ fetch: CURSEFORGE_FETCH, token: "token" });

            const success = await api.deleteFile(1, 1);

            expect(success).toBe(true);
        });

        test("returns false if the specified file doesn't exist", async () => {
            const api = new CurseForgeUploadApiClient({ fetch: CURSEFORGE_FETCH, token: "token" });

            const success = await api.deleteFile(1, -42);

            expect(success).toBe(false);
        });

        test("returns false if the specified file belongs to a different project", async () => {
            const api = new CurseForgeUploadApiClient({ fetch: CURSEFORGE_FETCH, token: "token" });

            const success = await api.deleteFile(1, 4);

            expect(success).toBe(false);
        });
    });
});
