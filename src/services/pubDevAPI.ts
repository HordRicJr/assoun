import axios from 'axios';
import { PubDevPackage, PackageSearchResult, PackageDetails, PackageScore } from '../types';

export class PubDevAPI {
  private readonly BASE_URL = 'https://pub.dev/api';
  
  /**
   * Search for packages on pub.dev
   * @param query Search query string
   * @param page Page number (default: 1)
   * @returns Array of matching packages with enriched details
   */
  async searchPackages(query: string, page: number = 1): Promise<PubDevPackage[]> {
    const maxRetries = 3;
    let lastError: any;
    
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        console.log(`[PubDevAPI] Searching for: "${query}", page: ${page} (attempt ${attempt}/${maxRetries})`);
        
        const response = await axios.get<PackageSearchResult>(
          `${this.BASE_URL}/search`,
          {
            params: {
              q: query,
              page: page
            },
            timeout: 30000
          }
        );
      
      console.log(`[PubDevAPI] Search response:`, response.data);
      console.log(`[PubDevAPI] Found ${response.data.packages?.length || 0} packages`);
      
      if (!response.data.packages || response.data.packages.length === 0) {
        return [];
      }
      
      // L'API de recherche ne retourne QUE les noms, on doit enrichir avec les détails
      console.log(`[PubDevAPI] Enriching ${response.data.packages.length} packages with details...`);
      
      const enrichedPackages = await Promise.all(
        response.data.packages.map(async (item) => {
          try {
            const details = await this.getPackageDetails(item.package);
            return {
              package: item.package,
              latest: {
                version: details.latest?.version || 'unknown',
                pubspec: {
                  name: item.package,
                  description: details.latest?.pubspec?.description || 'No description available',
                  homepage: details.latest?.pubspec?.homepage,
                  repository: details.latest?.pubspec?.repository
                }
              }
            };
          } catch (error) {
            console.error(`[PubDevAPI] Failed to get details for ${item.package}:`, error);
            return {
              package: item.package,
              latest: {
                version: 'unknown',
                pubspec: {
                  name: item.package,
                  description: 'Failed to load description'
                }
              }
            };
          }
        })
      );
      
        console.log(`[PubDevAPI] Enriched ${enrichedPackages.length} packages with full details`);
        return enrichedPackages;
      } catch (error) {
        lastError = error;
        console.error(`[PubDevAPI] Search error (attempt ${attempt}/${maxRetries}):`, error);
        if (axios.isAxiosError(error)) {
          console.error('[PubDevAPI] Response status:', error.response?.status);
          console.error('[PubDevAPI] Response data:', error.response?.data);
        }
        
        if (attempt < maxRetries) {
          const delay = attempt * 1000; // 1s, 2s, 3s
          console.log(`[PubDevAPI] Retrying in ${delay}ms...`);
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }
    }
    
    throw new Error(`Failed to search packages after ${maxRetries} attempts: ${lastError instanceof Error ? lastError.message : 'Unknown error'}`);
  }

  /**
   * Get detailed information about a specific package
   * @param packageName Name of the package
   * @returns Package details
   */
  async getPackageDetails(packageName: string): Promise<PackageDetails> {
    try {
      const response = await axios.get<PackageDetails>(
        `${this.BASE_URL}/packages/${packageName}`,
        { timeout: 30000 }
      );
      return response.data;
    } catch (error) {
      throw new Error(`Failed to get package details: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Get all available versions of a package
   * @param packageName Name of the package
   * @returns Array of version strings
   */
  async getPackageVersions(packageName: string): Promise<string[]> {
    try {
      const details = await this.getPackageDetails(packageName);
      const versions = details.versions || [];
      // Extract version strings from objects or use strings directly
      return versions.map(v => typeof v === 'string' ? v : v.version);
    } catch (error) {
      throw new Error(`Failed to get package versions: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Get package score and metrics
   * @param packageName Name of the package
   * @returns Package score information
   */
  async getPackageScore(packageName: string): Promise<PackageScore | null> {
    try {
      const response = await axios.get<PackageScore>(
        `${this.BASE_URL}/packages/${packageName}/score`,
        { timeout: 30000 }
      );
      return response.data;
    } catch (error) {
      console.error(`Failed to get package score for ${packageName}:`, error);
      return null;
    }
  }

  /**
   * Search packages with specific filters
   * @param options Search filter options
   * @returns Array of matching packages
   */
  async searchWithFilters(options: {
    query?: string;
    topics?: string[];
    platforms?: string[];
    sdks?: string[];
  }): Promise<PubDevPackage[]> {
    const searchTerms: string[] = [];
    
    if (options.query) {
      searchTerms.push(options.query);
    }
    if (options.topics) {
      searchTerms.push(...options.topics.map(t => `topic:${t}`));
    }
    if (options.platforms) {
      searchTerms.push(...options.platforms.map(p => `platform:${p}`));
    }
    if (options.sdks) {
      searchTerms.push(...options.sdks.map(s => `sdk:${s}`));
    }
    
    const query = searchTerms.join(' ');
    return this.searchPackages(query);
  }

  /**
   * Get popular Flutter packages
   * @param limit Number of packages to return (default: 10)
   * @returns Array of popular packages
   */
  async getPopularPackages(limit: number = 10): Promise<PubDevPackage[]> {
    try {
      const packages = await this.searchWithFilters({
        sdks: ['flutter']
      });
      return packages.slice(0, limit);
    } catch (error) {
      console.error('Error getting popular packages:', error);
      return [];
    }
  }

  /**
   * Get the latest version of a package
   * @param packageName Name of the package
   * @returns Latest version string or null if not found
   */
  async getLatestVersion(packageName: string): Promise<string | null> {
    try {
      const details = await this.getPackageDetails(packageName);
      return details.latest?.version || null;
    } catch (error) {
      console.error(`Error getting latest version for ${packageName}:`, error);
      return null;
    }
  }

  /**
   * Check if a package has an available update
   * @param packageName Name of the package
   * @param currentVersion Current version installed
   * @returns Update information
   */
  async checkForUpdate(packageName: string, currentVersion: string): Promise<{
    hasUpdate: boolean;
    latestVersion: string | null;
    currentVersionClean: string;
  }> {
    const latestVersion = await this.getLatestVersion(packageName);
    const currentVersionClean = currentVersion.replace(/[\^~>=<]/g, '').trim();
    
    if (!latestVersion) {
      return { hasUpdate: false, latestVersion: null, currentVersionClean };
    }

    const hasUpdate = this.compareVersions(latestVersion, currentVersionClean) > 0;
    return { hasUpdate, latestVersion, currentVersionClean };
  }

  /**
   * Compare two semantic versions
   * @param v1 First version
   * @param v2 Second version
   * @returns 1 if v1 > v2, -1 if v1 < v2, 0 if equal
   */
  compareVersions(v1: string, v2: string): number {
    const parts1 = v1.split('.').map(Number);
    const parts2 = v2.split('.').map(Number);

    for (let i = 0; i < Math.max(parts1.length, parts2.length); i++) {
      const part1 = parts1[i] || 0;
      const part2 = parts2[i] || 0;

      if (part1 > part2) {return 1;}
      if (part1 < part2) {return -1;}
    }

    return 0;
  }
}
