import axios from 'axios';
import { PubDevPackage, PackageSearchResult, PackageDetails, PackageScore } from '../types';

export class PubDevAPI {
  private readonly BASE_URL = 'https://pub.dev/api';
  
  /**
   * Search for packages on pub.dev
   * @param query Search query string
   * @param page Page number (default: 1)
   * @returns Array of matching packages
   */
  async searchPackages(query: string, page: number = 1): Promise<PubDevPackage[]> {
    try {
      const response = await axios.get<PackageSearchResult>(
        `${this.BASE_URL}/search`,
        {
          params: {
            q: query,
            page: page
          },
          timeout: 10000
        }
      );
      
      return response.data.packages || [];
    } catch (error) {
      console.error('Error searching packages:', error);
      throw new Error(`Failed to search packages: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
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
        { timeout: 10000 }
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
      return details.versions || [];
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
        { timeout: 10000 }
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
}
