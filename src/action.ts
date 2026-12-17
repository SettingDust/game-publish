/* ************************************************************************ */
/*               WARNING: AUTO-GENERATED FILE - DO NOT EDIT!                */
/*                                                                          */
/* Please be advised that this is an auto-generated file and should NOT be  */
/*       modified. Any changes made to this file WILL BE OVERWRITTEN.       */
/*                                                                          */
/*     To make changes to the contents of this file, please modify the      */
/* action.template.yml file instead. This will ensure that your changes are */
/*              properly reflected in the auto-generated file.              */
/* ************************************************************************ */
/* eslint-disable */
import { ModrinthUnfeatureMode } from "@/platforms/modrinth/modrinth-unfeature-mode";
import { SecureString } from "@/utils/security/secure-string";
import { FileInfo } from "@/utils/io/file-info";
import { VersionType } from "@/utils/versioning/version-type";
import { LoaderEnvironmentType } from "@/loaders/loader-environment-type";
import { Dependency } from "@/dependencies/dependency";
import { GameVersionFilter } from "@/games/game-version-filter";
import { JavaVersion } from "@/utils/java/java-version";
import { FailMode } from "@/utils/errors/fail-mode";
import { UploadedFile } from "@/platforms/uploaded-file";

/**
 * Your one-stop GitHub Action for seamless Minecraft project publication across various platforms.
 */
export const ACTION_NAME = "game-publish";

/**
 * The input parameters for the action.
 */
export interface McPublishInput {
    /**
     * Options used to publish Minecraft projects to Modrinth.
     */
    modrinth?: {
        /**
         * The unique identifier of your Modrinth project.
         */
        id?: string;

        /**
         * Set to true to feature the version on Modrinth; false otherwise.
         */
        featured?: boolean;

        /**
         * Sets the behavior for unfeaturing older Modrinth versions.
         */
        unfeatureMode?: ModrinthUnfeatureMode;

        /**
         * Your Modrinth API token.
         */
        token?: SecureString;

        /**
         * Set to true to delete the already published versions on all platforms if publishing to any of the platforms fails. Prevents partially published releases.
         */
        rollback?: boolean;

        /**
         * An array of globs determining which files to upload.
         */
        files?: FileInfo[];

        /**
         * The name of the version.
         */
        name?: string;

        /**
         * The version number.
         */
        version?: string;

        /**
         * The version type - alpha, beta, or release.
         */
        versionType?: VersionType;

        /**
         * The changelog for this version.
         */
        changelog?: string;

        /**
         * The path or glob of the changelog file. If provided, the action extracts the changelog entry for the version specified by the 'version' input. Falls back to the global 'changelog' input if the version is not found in the file.
         */
        changelogFile?: string;

        /**
         * The format of the changelog. Used by CurseForge to determine how to render the changelog. Supported values are 'markdown', 'text', and 'html'.
         */
        changelogFormat?: string;

        /**
         * An array of supported mod loaders.
         */
        loaders?: string[];

        /**
         * A set of supported environments.
         */
        environment?: LoaderEnvironmentType;

        /**
         * An array of supported Minecraft versions.
         */
        gameVersions?: string[];

        /**
         * An array of dependencies required by your project.
         */
        dependencies?: Dependency[];

        /**
         * Controls the method used to filter game versions.
         */
        gameVersionFilter?: GameVersionFilter;

        /**
         * An array of Java versions compatible with your project.
         */
        java?: JavaVersion[];

        /**
         * Defines the maximum number of asset publishing attempts.
         */
        retryAttempts?: number;

        /**
         * Specifies the delay (in milliseconds) between asset publishing attempts.
         */
        retryDelay?: number;

        /**
         * Controls how the action responds to errors during the mod publishing process.
         */
        failMode?: FailMode;
    };

    /**
     * Options used to publish Minecraft projects to CurseForge.
     */
    curseforge?: {
        /**
         * The unique identifier of your CurseForge project.
         */
        id?: string;

        /**
         * Existing CurseForge main file ID. Upload only the explicit curseforge-files as attachments; never create a main file.
         */
        parentFileId?: string;

        /**
         * Your CurseForge API token.
         */
        token?: SecureString;

        /**
         * An array of globs determining which server pack files to upload to CurseForge.
         */
        serverFiles?: FileInfo[];

        /**
         * The display name of the server pack files.
         */
        serverName?: string;

        /**
         * Set to true to delete the already published versions on all platforms if publishing to any of the platforms fails. Prevents partially published releases.
         */
        rollback?: boolean;

        /**
         * An array of globs determining which files to upload.
         */
        files?: FileInfo[];

        /**
         * The name of the version.
         */
        name?: string;

        /**
         * The version number.
         */
        version?: string;

        /**
         * The version type - alpha, beta, or release.
         */
        versionType?: VersionType;

        /**
         * The changelog for this version.
         */
        changelog?: string;

        /**
         * The path or glob of the changelog file. If provided, the action extracts the changelog entry for the version specified by the 'version' input. Falls back to the global 'changelog' input if the version is not found in the file.
         */
        changelogFile?: string;

        /**
         * The format of the changelog. Used by CurseForge to determine how to render the changelog. Supported values are 'markdown', 'text', and 'html'.
         */
        changelogFormat?: string;

        /**
         * An array of supported mod loaders.
         */
        loaders?: string[];

        /**
         * A set of supported environments.
         */
        environment?: LoaderEnvironmentType;

        /**
         * An array of supported Minecraft versions.
         */
        gameVersions?: string[];

        /**
         * An array of dependencies required by your project.
         */
        dependencies?: Dependency[];

        /**
         * Controls the method used to filter game versions.
         */
        gameVersionFilter?: GameVersionFilter;

        /**
         * An array of Java versions compatible with your project.
         */
        java?: JavaVersion[];

        /**
         * Defines the maximum number of asset publishing attempts.
         */
        retryAttempts?: number;

        /**
         * Specifies the delay (in milliseconds) between asset publishing attempts.
         */
        retryDelay?: number;

        /**
         * Controls how the action responds to errors during the mod publishing process.
         */
        failMode?: FailMode;
    };

    /**
     * Options used to publish Minecraft projects to GitHub.
     */
    github?: {
        /**
         * The tag name for the release where assets will be uploaded.
         */
        tag?: string;

        /**
         * Set to true to generate a changelog automatically for this release; false otherwise. Ignored if the GitHub Release already exists.
         */
        generateChangelog?: boolean;

        /**
         * Set to true to create a draft release; false otherwise. Ignored if the GitHub Release already exists.
         */
        draft?: boolean;

        /**
         * Set to true to mark the release as a prerelease; false otherwise. Ignored if the GitHub Release already exists.
         */
        prerelease?: boolean;

        /**
         * Defines the commitish value that determines where the Git tag is created from. Can be any branch or commit SHA. Ignored if the Git tag already exists.
         */
        commitish?: string;

        /**
         * If specified, creates and links a discussion of the specified **existing** category to the release. Ignored if the GitHub Release already exists.
         */
        discussion?: string;

        /**
         * Your GitHub API token.
         */
        token?: SecureString;

        /**
         * The name of the version.
         */
        name?: string;

        /**
         * The repository where the release will be created, formatted as 'username/repository'. Defaults to the current repository.
         */
        repository?: string;

        /**
         * Set to true to replace files that already exist in the release; false to skip uploading such files. Only applies when updating an existing release.
         */
        overwriteFiles?: boolean;

        /**
         * Specifies whether this release should be marked as the latest release. Accepts 'true', 'false', or 'legacy'. Drafts and prereleases cannot be set as latest. Only applies when creating a new release.
         */
        makeLatest?: string;

        /**
         * Set to true to append the changelog to the body of an existing release instead of replacing it. Only applies when updating an existing release and a changelog is provided.
         */
        appendBody?: boolean;

        /**
         * The tag used as the base for generating release notes. Only used when 'github-generate-changelog' is true.
         */
        previousTag?: string;

        /**
         * Set to true to upload files sequentially in the specified order; false (default) to upload files concurrently, which is faster.
         */
        preserveOrder?: boolean;

        /**
         * Set to true to delete the already published versions on all platforms if publishing to any of the platforms fails. Prevents partially published releases.
         */
        rollback?: boolean;

        /**
         * An array of globs determining which files to upload.
         */
        files?: FileInfo[];

        /**
         * The version number.
         */
        version?: string;

        /**
         * The version type - alpha, beta, or release.
         */
        versionType?: VersionType;

        /**
         * The changelog for this version.
         */
        changelog?: string;

        /**
         * The path or glob of the changelog file. If provided, the action extracts the changelog entry for the version specified by the 'version' input. Falls back to the global 'changelog' input if the version is not found in the file.
         */
        changelogFile?: string;

        /**
         * The format of the changelog. Used by CurseForge to determine how to render the changelog. Supported values are 'markdown', 'text', and 'html'.
         */
        changelogFormat?: string;

        /**
         * An array of supported mod loaders.
         */
        loaders?: string[];

        /**
         * A set of supported environments.
         */
        environment?: LoaderEnvironmentType;

        /**
         * An array of supported Minecraft versions.
         */
        gameVersions?: string[];

        /**
         * An array of dependencies required by your project.
         */
        dependencies?: Dependency[];

        /**
         * Controls the method used to filter game versions.
         */
        gameVersionFilter?: GameVersionFilter;

        /**
         * An array of Java versions compatible with your project.
         */
        java?: JavaVersion[];

        /**
         * Defines the maximum number of asset publishing attempts.
         */
        retryAttempts?: number;

        /**
         * Specifies the delay (in milliseconds) between asset publishing attempts.
         */
        retryDelay?: number;

        /**
         * Controls how the action responds to errors during the mod publishing process.
         */
        failMode?: FailMode;
    };

    /**
     * An array of globs determining which files to upload.
     */
    files?: FileInfo[];

    /**
     * The name of the version.
     */
    name?: string;

    /**
     * The version number.
     */
    version?: string;

    /**
     * The version type - alpha, beta, or release.
     */
    versionType?: VersionType;

    /**
     * The changelog for this version.
     */
    changelog?: string;

    /**
     * The path or glob of the changelog file. If provided, the action extracts the changelog entry for the version specified by the 'version' input. Falls back to the global 'changelog' input if the version is not found in the file.
     */
    changelogFile?: string;

    /**
     * The format of the changelog. Used by CurseForge to determine how to render the changelog. Supported values are 'markdown', 'text', and 'html'.
     */
    changelogFormat?: string;

    /**
     * An array of supported mod loaders.
     */
    loaders?: string[];

    /**
     * A set of supported environments.
     */
    environment?: LoaderEnvironmentType;

    /**
     * An array of supported Minecraft versions.
     */
    gameVersions?: string[];

    /**
     * An array of dependencies required by your project.
     */
    dependencies?: Dependency[];

    /**
     * Controls the method used to filter game versions.
     */
    gameVersionFilter?: GameVersionFilter;

    /**
     * An array of Java versions compatible with your project.
     */
    java?: JavaVersion[];

    /**
     * Defines the maximum number of asset publishing attempts.
     */
    retryAttempts?: number;

    /**
     * Specifies the delay (in milliseconds) between asset publishing attempts.
     */
    retryDelay?: number;

    /**
     * Controls how the action responds to errors during the mod publishing process.
     */
    failMode?: FailMode;

    /**
     * Set to true to delete the already published versions on all platforms if publishing to any of the platforms fails. Prevents partially published releases.
     */
    rollback?: boolean;
};

/**
 * Options used to publish Minecraft projects to Modrinth.
 */
export type ModrinthUploadRequest = McPublishInput["modrinth"];

/**
 * Options used to publish Minecraft projects to CurseForge.
 */
export type CurseForgeUploadRequest = McPublishInput["curseforge"];

/**
 * Options used to publish Minecraft projects to GitHub.
 */
export type GitHubUploadRequest = McPublishInput["github"];

/**
 * The output parameters provided by the action.
 */
export interface McPublishOutput {
    /**
     * Report detailing the status of the project published on Modrinth.
     */
    modrinth: {
        /**
         * The unique identifier of your Modrinth project.
         */
        id: string;

        /**
         * The unique identifier of the version published on Modrinth by this action.
         */
        version: string;

        /**
         * The URL directing to the newly published version on Modrinth.
         */
        url: string;

        /**
         * A JSON object mapping asset file names to their download URLs for Modrinth.
         */
        files: string;

        /**
         * A JSON array of objects, each containing details about the files published for the new version on Modrinth, such as file `name`, `id`, and download `url`.
         */
        assets: UploadedFile[];
    };

    /**
     * Report detailing the status of the project published on CurseForge.
     */
    curseforge: {
        /**
         * The unique identifier of your CurseForge project.
         */
        id: number;

        /**
         * The unique identifier of the version published on CurseForge by this action.
         */
        version: number;

        /**
         * The URL directing to the newly published version on CurseForge.
         */
        url: string;

        /**
         * A JSON object mapping asset file names to their download URLs for CurseForge.
         */
        files: string;

        /**
         * A JSON array of objects, each containing details about the files published for the new version on CurseForge, such as file `name`, `id`, and download `url`.
         */
        assets: UploadedFile[];
    };

    /**
     * Report detailing the status of the project published on GitHub.
     */
    github: {
        /**
         * The full repository name on GitHub, formatted as 'username/repository'.
         */
        repo: string;

        /**
         * The Git tag associated with the new or updated release published on GitHub.
         */
        tag: string;

        /**
         * The URL directing to the newly published version on GitHub.
         */
        url: string;

        /**
         * A JSON object mapping asset file names to their download URLs for GitHub.
         */
        files: string;

        /**
         * A JSON array of objects, each containing details about the files published for the new version on GitHub, such as file `name`, `id`, and download `url`.
         */
        assets: UploadedFile[];
    };
};

/**
 * Report detailing the status of the project published on Modrinth.
 */
export type ModrinthUploadReport = McPublishOutput["modrinth"];

/**
 * Report detailing the status of the project published on CurseForge.
 */
export type CurseForgeUploadReport = McPublishOutput["curseforge"];

/**
 * Report detailing the status of the project published on GitHub.
 */
export type GitHubUploadReport = McPublishOutput["github"];
