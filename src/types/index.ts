// Type definitions for pub.dev API responses

export interface PubDevPackage {
  package: string;
  latest: {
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

export interface PackageSearchResult {
  packages: PubDevPackage[];
  next?: string;
}

export interface PackageDetails {
  name: string;
  latest: {
    version: string;
    pubspec: any;
    archive_url: string;
    published: string;
  };
  versions: string[];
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
