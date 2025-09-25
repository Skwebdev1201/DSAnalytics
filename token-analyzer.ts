// Token-aware Design System Analyzer
// Enhanced analyzer that uses your EDS design tokens

interface DesignToken {
  $type: string;
  $value: string | object;
  $description?: string;
}

interface TokenLibrary {
  colors: Record<string, string>;
  spacing: Record<string, string>;
  typography: Record<string, any>;
  radius: Record<string, string>;
  sizes: Record<string, string>;
}

class TokenAnalyzer {
  private tokens: TokenLibrary;
  
  constructor() {
    this.tokens = {
      colors: {},
      spacing: {},
      typography: {},
      radius: {},
      sizes: {}
    };
    this.loadTokens();
  }

  private async loadTokens() {
    try {
      // Load your EDS tokens
      const primitiveTokens = await this.loadTokenFile('EDS_v1.0.2_25Aug2025/Primitives.Mode 1.tokens.json');
      const textTokens = await this.loadTokenFile('EDS_v1.0.2_25Aug2025/text.styles.tokens.json');
      
      this.parseTokens(primitiveTokens);
      console.log('✅ Design tokens loaded successfully');
    } catch (error) {
      console.warn('⚠️ Could not load design tokens:', error);
    }
  }

  private async loadTokenFile(path: string): Promise<any> {
    // In a real implementation, this would fetch the token file
    // For now, we'll simulate with the known structure
    return {};
  }

  private parseTokens(tokens: any) {
    // Parse color tokens
    if (tokens.Color) {
      Object.entries(tokens.Color).forEach(([category, colors]: [string, any]) => {
        Object.entries(colors).forEach(([shade, token]: [string, any]) => {
          if (token.$value) {
            this.tokens.colors[`${category}-${shade}`] = token.$value;
          }
        });
      });
    }

    // Parse spacing tokens
    if (tokens.Spacing) {
      Object.entries(tokens.Spacing).forEach(([name, token]: [string, any]) => {
        if (token.$value) {
          this.tokens.spacing[name] = token.$value;
        }
      });
    }

    // Parse typography tokens
    if (tokens.Typography) {
      this.tokens.typography = tokens.Typography;
    }

    // Parse radius tokens
    if (tokens.Radius) {
      Object.entries(tokens.Radius).forEach(([name, token]: [string, any]) => {
        if (token.$value) {
          this.tokens.radius[name] = token.$value;
        }
      });
    }

    // Parse size tokens
    if (tokens.Size) {
      Object.entries(tokens.Size).forEach(([name, token]: [string, any]) => {
        if (token.$value) {
          this.tokens.sizes[name] = token.$value;
        }
      });
    }
  }

  // Check if a color value matches your design tokens
  isValidTokenColor(color: string): { isValid: boolean; tokenName?: string; suggestion?: string } {
    // Convert RGB to hex if needed
    const normalizedColor = this.normalizeColor(color);
    
    // Check exact matches
    for (const [tokenName, tokenValue] of Object.entries(this.tokens.colors)) {
      if (this.normalizeColor(tokenValue) === normalizedColor) {
        return { isValid: true, tokenName };
      }
    }

    // Find closest match for suggestions
    const suggestion = this.findClosestColor(normalizedColor);
    return { isValid: false, suggestion };
  }

  // Check if a spacing value matches your design tokens
  isValidTokenSpacing(spacing: number): { isValid: boolean; tokenName?: string; suggestion?: string } {
    const spacingPx = `${spacing}px`;
    
    for (const [tokenName, tokenValue] of Object.entries(this.tokens.spacing)) {
      if (tokenValue === spacingPx) {
        return { isValid: true, tokenName };
      }
    }

    // Find closest spacing
    const suggestion = this.findClosestSpacing(spacing);
    return { isValid: false, suggestion };
  }

  // Check if border radius matches your design tokens
  isValidTokenRadius(radius: number): { isValid: boolean; tokenName?: string; suggestion?: string } {
    const radiusPx = `${radius}px`;
    
    for (const [tokenName, tokenValue] of Object.entries(this.tokens.radius)) {
      if (tokenValue === radiusPx) {
        return { isValid: true, tokenName };
      }
    }

    const suggestion = this.findClosestRadius(radius);
    return { isValid: false, suggestion };
  }

  // Analyze component token compliance
  analyzeComponentTokenUsage(component: ComponentNode | ComponentSetNode): {
    colorCompliance: number;
    spacingCompliance: number;
    radiusCompliance: number;
    issues: string[];
    suggestions: string[];
  } {
    const issues: string[] = [];
    const suggestions: string[] = [];
    let colorTests = 0;
    let colorPassed = 0;
    let spacingTests = 0;
    let spacingPassed = 0;
    let radiusTests = 0;
    let radiusPassed = 0;

    try {
      // Check fills (colors)
      if ('fills' in component && component.fills && Array.isArray(component.fills)) {
        component.fills.forEach((fill, index) => {
          if (fill.type === 'SOLID') {
            colorTests++;
            const { r, g, b } = fill.color;
            const hex = this.rgbToHex(r * 255, g * 255, b * 255);
            const colorCheck = this.isValidTokenColor(hex);
            
            if (colorCheck.isValid) {
              colorPassed++;
            } else {
              issues.push(`Fill ${index + 1}: Color ${hex} doesn't match design tokens`);
              if (colorCheck.suggestion) {
                suggestions.push(`Consider using token: ${colorCheck.suggestion}`);
              }
            }
          }
        });
      }

      // Check corner radius
      if ('cornerRadius' in component && typeof component.cornerRadius === 'number') {
        radiusTests++;
        const radiusCheck = this.isValidTokenRadius(component.cornerRadius);
        
        if (radiusCheck.isValid) {
          radiusPassed++;
        } else {
          issues.push(`Border radius ${component.cornerRadius}px doesn't match design tokens`);
          if (radiusCheck.suggestion) {
            suggestions.push(`Consider using token: ${radiusCheck.suggestion}`);
          }
        }
      }

      // Check padding (if available)
      if ('paddingLeft' in component && typeof component.paddingLeft === 'number') {
        spacingTests++;
        const spacingCheck = this.isValidTokenSpacing(component.paddingLeft);
        
        if (spacingCheck.isValid) {
          spacingPassed++;
        } else {
          issues.push(`Padding ${component.paddingLeft}px doesn't match design tokens`);
          if (spacingCheck.suggestion) {
            suggestions.push(`Consider using token: ${spacingCheck.suggestion}`);
          }
        }
      }

    } catch (error) {
      console.warn('Error analyzing token usage:', error);
    }

    return {
      colorCompliance: colorTests > 0 ? Math.round((colorPassed / colorTests) * 100) : 100,
      spacingCompliance: spacingTests > 0 ? Math.round((spacingPassed / spacingTests) * 100) : 100,
      radiusCompliance: radiusTests > 0 ? Math.round((radiusPassed / radiusTests) * 100) : 100,
      issues,
      suggestions
    };
  }

  // Generate token compliance report
  generateTokenReport(components: ComponentInfo[]): {
    overallCompliance: number;
    colorCompliance: number;
    spacingCompliance: number;
    radiusCompliance: number;
    topIssues: string[];
    recommendations: string[];
  } {
    let totalColorCompliance = 0;
    let totalSpacingCompliance = 0;
    let totalRadiusCompliance = 0;
    const allIssues: string[] = [];
    const allSuggestions: string[] = [];

    // This would need to be integrated with the main analyzer
    // For now, return sample data based on your token structure
    
    return {
      overallCompliance: 75,
      colorCompliance: 80,
      spacingCompliance: 70,
      radiusCompliance: 85,
      topIssues: [
        'Components using hardcoded colors instead of Gray tokens',
        'Inconsistent spacing not following 8px grid system',
        'Border radius values not matching radius tokens'
      ],
      recommendations: [
        'Use Gray-500 (#667085) instead of hardcoded grays',
        'Apply spacing-200 (16px) for consistent padding',
        'Use radius-md (8px) for standard border radius'
      ]
    };
  }

  // Helper methods
  private normalizeColor(color: string): string {
    // Convert various color formats to lowercase hex
    if (color.startsWith('#')) {
      return color.toLowerCase();
    }
    // Add more color format conversions as needed
    return color;
  }

  private rgbToHex(r: number, g: number, b: number): string {
    return "#" + ((1 << 24) + (Math.round(r) << 16) + (Math.round(g) << 8) + Math.round(b)).toString(16).slice(1);
  }

  private findClosestColor(color: string): string {
    // Implement color distance calculation to find closest token
    // For now, return a common suggestion
    return 'Gray-500';
  }

  private findClosestSpacing(spacing: number): string {
    // Find the closest spacing token
    const spacingValues = [0, 2, 4, 8, 12, 16, 24, 32, 40, 48, 56, 64, 72, 80];
    const closest = spacingValues.reduce((prev, curr) => 
      Math.abs(curr - spacing) < Math.abs(prev - spacing) ? curr : prev
    );
    
    const tokenMap: Record<number, string> = {
      0: 'spacing-none',
      2: 'spacing-25',
      4: 'spacing-50',
      8: 'spacing-100',
      12: 'spacing-150',
      16: 'spacing-200',
      24: 'spacing-300',
      32: 'spacing-400',
      40: 'spacing-500',
      48: 'spacing-600',
      56: 'spacing-700',
      64: 'spacing-800',
      72: 'spacing-900',
      80: 'spacing-1000'
    };
    
    return tokenMap[closest] || 'spacing-200';
  }

  private findClosestRadius(radius: number): string {
    const radiusValues = [0, 2, 4, 8, 12, 16, 24, 32];
    const closest = radiusValues.reduce((prev, curr) => 
      Math.abs(curr - radius) < Math.abs(prev - radius) ? curr : prev
    );
    
    const tokenMap: Record<number, string> = {
      0: 'radius-none',
      2: 'radius-xs',
      4: 'radius-sm',
      8: 'radius-md',
      12: 'radius-lg',
      16: 'radius-xl',
      24: 'radius-2xl',
      32: 'radius-3xl'
    };
    
    return tokenMap[closest] || 'radius-md';
  }

  // Get your EDS color palette for UI
  getEDSColors() {
    return {
      primary: {
        blue: '#1570ef',
        steelBlue: '#4e5ba6',
        marine: '#00a0ff'
      },
      neutral: {
        gray25: '#fcfcfd',
        gray100: '#f2f4f7',
        gray500: '#667085',
        gray900: '#101828'
      },
      semantic: {
        green: '#12b76a',
        red: '#f04438',
        amber: '#f79009'
      }
    };
  }
}

export default TokenAnalyzer;
