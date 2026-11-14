export { DEFAULT_VERSION_INTERVAL_MS } from "./versionTypes";
export type { DiffPart, VersionAuthor, VersionMeta, VersionRecord, VersionStorage } from "./versionTypes";
export { documentText, diffDocuments, diffText } from "./versionDiff";
export { createMemoryVersionStore, createServerVersionStorage } from "./versionStore";
export type { MemoryVersionStoreOptions, ServerVersionStorageOptions } from "./versionStore";
export { captureVersionData, versionToJSON } from "./versionSnapshot";
export type { VersionsHandle, VersionsOptions } from "./versionHandle";
export { createVersionExtensions, versionsOf } from "./versionExtension";
