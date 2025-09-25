

# Design System Analytics Plugin

A comprehensive Figma plugin for analyzing and maintaining design systems. This plugin provides detailed insights into your component library health, usage analytics, and maintenance recommendations.

## 🚀 Features

### Core Features
- **Component Overview**: Scan all components grouped by page
- **Missing Information Detection**: Identify components missing variables, styles, descriptions, or prototype links
- **Health Scoring**: Calculate overall design system health based on completeness
- **Naming Pattern Analysis**: Detect inconsistent naming conventions

### Analytics & Reporting
- **Usage Tracking**: Monitor component usage patterns (placeholder for Figma Analytics API)
- **Health Metrics**: Comprehensive scoring system for design system maintenance
- **Export Options**: CSV and JSON export for further analysis
- **Summary Generation**: Create detailed summary frames within Figma

### UI Features
- **Modern Dark Theme**: Clean, minimal interface following Figma's design language
- **Tabbed Interface**: Organized sections for different analysis types
- **Real-time Updates**: Live data refresh and analysis
- **Responsive Design**: Optimized for Figma's plugin window

## 🛠️ Installation

### Prerequisites
- Node.js 16+ and npm
- Figma desktop app

### Setup Steps

1. **Clone/Download** the plugin files to your local machine

2. **Install Dependencies**:
   ```bash
   npm install
   ```

3. **Build the Plugin**:
   ```bash
   # Build TypeScript code
   npm run build
   
   # Build UI (optional, for development)
   npm run build:ui
   ```

4. **Install in Figma**:
   - Open Figma desktop app
   - Go to Plugins → Development → Import plugin from manifest
   - Select the `manifest.json` file from this project

## 📱 Usage

### Getting Started

1. **Launch the Plugin**: Find "DS Analytics" in your plugins list
2. **Analyze Library**: Click "Analyze Library" to scan your design system
3. **Review Results**: Navigate through tabs to explore different insights

### Tab Overview

#### 📊 Overview
- Library health metrics
- Component counts by page
- Quick health score assessment

#### ⚠️ Missing Info
- Components missing variables
- Components missing styles
- Components without descriptions
- Components without prototype links

#### 📈 Usage Analytics
- Component usage statistics
- Usage trends (when analytics API is available)
- Most/least used components

#### 📋 Summary
- Generate summary frames in Figma
- Export data to CSV/JSON
- Detailed health breakdown

### Key Actions

- **Analyze Library**: Scans entire design system for components and metadata
- **Generate Summary**: Creates a detailed summary frame in your Figma file
- **Export Data**: Download analysis results for external reporting
- **Refresh Data**: Update analysis results after making changes

## 🔧 Development

### Project Structure
```
├── code.ts              # Main plugin logic (Figma API)
├── ui.html              # HTML entry point
├── ui.tsx               # React UI components
├── manifest.json        # Plugin configuration
├── package.json         # Dependencies and scripts
├── tsconfig.json        # TypeScript configuration
├── vite.config.js       # Build configuration
├── tailwind.config.js   # CSS framework configuration
└── postcss.config.js    # CSS processing configuration
```

### Available Scripts

```bash
npm run build          # Build TypeScript code
npm run build:ui       # Build React UI with Vite
npm run dev            # Start development server
npm run lint           # Run ESLint
npm run lint:fix       # Fix ESLint issues
npm run watch          # Watch mode for TypeScript
```

### Architecture

- **code.ts**: Contains the `DesignSystemAnalyzer` class that interfaces with Figma's API
- **ui.tsx**: React components for the plugin interface
- **Communication**: Uses `postMessage` for UI-plugin communication
- **State Management**: React hooks for local state management

### Extending the Plugin

#### Adding New Analytics
1. Extend the `AnalyticsData` interface in `code.ts`
2. Add new methods to `DesignSystemAnalyzer` class
3. Update the message handling in the main plugin loop
4. Add corresponding UI components in `ui.tsx`

#### Custom Health Metrics
1. Modify the `calculateHealthMetrics()` method
2. Add new health indicators to the `LibraryHealth` interface
3. Update the UI to display new metrics

#### Figma Analytics API Integration
When Figma's analytics API becomes available:
1. Replace placeholder methods in `getComponentUsageAnalytics()`
2. Implement real usage tracking in `identifyUnusedComponents()`
3. Add trend analysis for component usage over time

## 🎨 UI Customization

The plugin uses Tailwind CSS for styling with a custom color palette matching Figma's design language:

- **Primary**: `#18a0fb` (Figma Blue)
- **Success**: `#4caf50` (Green)
- **Warning**: `#ff9800` (Yellow)
- **Error**: `#f44336` (Red)
- **Background**: `#1e1e1e` (Dark)
- **Surface**: `#161616` (Darker)

## 📊 Health Score Calculation

The plugin calculates a health score based on:
- **Variables**: Components using design tokens
- **Styles**: Components with applied styles
- **Descriptions**: Components with documentation
- **Prototype Links**: Components with interactions

Score = (Passed Checks / Total Checks) × 100

## 🔮 Future Enhancements

- **Real-time Analytics**: Integration with Figma's analytics API
- **Automated Fixes**: Suggest and apply fixes for common issues
- **Team Collaboration**: Share analysis results with team members
- **Historical Tracking**: Monitor design system health over time
- **Custom Rules**: Configurable health check rules
- **Integration**: Connect with external design system tools

## 🐛 Troubleshooting

### Common Issues

1. **Plugin won't load**: Ensure all dependencies are installed and code is built
2. **Analysis fails**: Check that you have components in your Figma file
3. **UI not rendering**: Verify React and Tailwind are properly loaded
4. **Export issues**: Check browser console for download errors

### Debug Mode

Enable debug logging by checking the browser console when the plugin is running.

## 📄 License

This project is open source and available under the MIT License.

## 🤝 Contributing

Contributions are welcome! Please feel free to submit issues, feature requests, or pull requests.

## 📞 Support

For support or questions:
1. Check the troubleshooting section above
2. Review the code comments for implementation details
3. Open an issue in the project repository

---

**Note**: This plugin is designed for Figma's plugin ecosystem and requires the Figma desktop application to run. Some features (like analytics) are placeholders for future Figma API capabilities.
