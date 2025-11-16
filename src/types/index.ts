// Type definitions for pub.dev API responses

export interface PubDevPackage {
  package: string;
  latest?: {
    version: string;
    pubspec: {
      name: string;
      description: string;
      homepage?: string;
      repository?: string;
      environment?: {
        sdk?: string;
      };
    };
  };
}

export interface PubDevSearchItem {
  package: string;
  version?: string;
  description?: string;
}

export interface PackageSearchResult {
  packages: PubDevSearchItem[];
  next?: string;
}

export interface PackageDetails {
  name: string;
  latest: {
    version: string;
    pubspec: any;
    archive_url: string;
    published: string;
    readme?: string;
  };
  versions: Array<{version: string} | string>;
  url?: string;
}

export interface PackageScore {
  grantedPoints: number;
  maxPoints: number;
  likeCount: number;
  popularityScore: number;
  tags: string[];
}

export interface PubspecYaml {
  name: string;
  description?: string;
  version?: string;
  environment?: {
    sdk?: string;
    flutter?: string;
  };
  dependencies?: { [key: string]: any };
  dev_dependencies?: { [key: string]: any };
  [key: string]: any;
}

export interface InstalledPackage {
  name: string;
  version: string;
  isDev: boolean;
}

export interface PackageUpdate {
  name: string;
  currentVersion: string;
  latestVersion: string;
  isDev: boolean;
  score?: PackageScore | null;
}

export interface PackageDetailsViewData {
  name: string;
  currentVersion: string;
  latestVersion: string | null;
  hasUpdate: boolean;
  isDev: boolean;
  score: PackageScore | null;
  description: string;
  homepage?: string;
  repository?: string;
  readme?: string;
  published?: string;
  versions?: string[];
}
