"use strict";
// Design System Analytics Plugin
// Main plugin logic for analyzing Figma design systems
var _a;
class DesignSystemAnalyzer {
    constructor() {
        this.components = [];
        this.analytics = { componentUsage: {}, usageTrends: {} };
        this.tokensByTheme = {};
        this.currentTheme = 'EDS';
        this.themeKeywords = {
            EDS: ['EDS', 'Enterprise', 'Enigma', 'eds', 'enterprise', 'enigma'],
            LEGO: ['LEGO', 'Lego', 'lego', 'Brick', 'brick', 'Bricks', 'bricks', 'Minifig', 'minifig', 'Minifigure', 'minifigure', 'Stud', 'stud', 'LEGO System', 'lego system', 'LEGO Design', 'lego design']
        };
        this.componentsWithIssues = new Set(); // Track components that had issues
        this.lastAnalysisTime = 0;
        this.debug = false; // reduce noisy logging when false
        this.initializeTokens();
    }
    // Get all pages for the dropdown
    getPages() {
        try {
            return figma.root.children
                .filter(page => page && page.type === 'PAGE')
                .map(page => ({ id: page.id, name: page.name }));
        }
        catch (error) {
            console.error('Error getting pages:', error);
            return [];
        }
    }
    // Auto-detect theme based on file content
    async detectTheme() {
        try {
            console.log('🔍 Auto-detecting theme from current file...');
            // Check document name
            const docName = figma.root.name.toLowerCase();
            console.log('Document name:', docName);
            // Check page names
            const pageNames = figma.root.children.map(page => page.name.toLowerCase());
            console.log('Page names:', pageNames);
            // Check component names and descriptions
            const componentNames = [];
            const componentDescriptions = [];
            for (const page of figma.root.children) {
                if (page.type === 'PAGE') {
                    const components = page.findAll(node => node.type === 'COMPONENT');
                    for (const component of components) {
                        componentNames.push(component.name.toLowerCase());
                        if ('description' in component && component.description) {
                            componentDescriptions.push(component.description.toLowerCase());
                        }
                    }
                }
            }
            console.log('Component names sample:', componentNames.slice(0, 10));
            console.log('Component descriptions sample:', componentDescriptions.slice(0, 5));
            // Score each theme based on matches
            const themeScores = {
                'EDS': 0,
                'LEGO': 0
            };
            // Check document name
            for (const [theme, keywords] of Object.entries(this.themeKeywords)) {
                for (const keyword of keywords) {
                    if (docName.includes(keyword.toLowerCase())) {
                        themeScores[theme] += 3; // High weight for document name
                    }
                }
            }
            // Check page names
            for (const pageName of pageNames) {
                for (const [theme, keywords] of Object.entries(this.themeKeywords)) {
                    for (const keyword of keywords) {
                        if (pageName.includes(keyword.toLowerCase())) {
                            themeScores[theme] += 2; // Medium weight for page names
                        }
                    }
                }
            }
            // Check component names (sample first 50 to avoid performance issues)
            const sampleComponents = componentNames.slice(0, 50);
            for (const componentName of sampleComponents) {
                for (const [theme, keywords] of Object.entries(this.themeKeywords)) {
                    for (const keyword of keywords) {
                        if (componentName.includes(keyword.toLowerCase())) {
                            themeScores[theme] += 1; // Lower weight for component names
                        }
                    }
                }
            }
            // Check component descriptions
            for (const description of componentDescriptions) {
                for (const [theme, keywords] of Object.entries(this.themeKeywords)) {
                    for (const keyword of keywords) {
                        if (description.includes(keyword.toLowerCase())) {
                            themeScores[theme] += 1; // Lower weight for descriptions
                        }
                    }
                }
            }
            console.log('Theme detection scores:', themeScores);
            // Determine the theme with highest score
            let detectedTheme = 'EDS'; // Default fallback
            let maxScore = 0;
            for (const [theme, score] of Object.entries(themeScores)) {
                if (score > maxScore) {
                    maxScore = score;
                    detectedTheme = theme;
                }
            }
            // If no clear winner, use token-based detection
            if (maxScore === 0) {
                console.log('No keyword matches found, using token-based detection...');
                detectedTheme = await this.detectThemeByTokens();
            }
            console.log(`🎯 Auto-detected theme: ${detectedTheme} (score: ${maxScore})`);
            return detectedTheme;
        }
        catch (error) {
            console.error('Error in theme detection:', error);
            return 'EDS'; // Safe fallback
        }
    }
    // Fallback: detect theme by analyzing token usage
    async detectThemeByTokens() {
        try {
            console.log('🔍 Detecting theme by token analysis...');
            // Initialize both theme tokens
            await this.initializeTokens();
            let edsMatches = 0;
            let legoMatches = 0;
            // Sample some components from the document to check token usage
            const sampleComponents = [];
            for (const page of figma.root.children) {
                if (page.type === 'PAGE') {
                    const components = page.findAll(node => node.type === 'COMPONENT');
                    sampleComponents.push(...components.slice(0, 10)); // Take first 10 from each page
                    if (sampleComponents.length >= 20)
                        break; // Limit to 20 components total
                }
            }
            console.log(`Found ${sampleComponents.length} components for token analysis`);
            for (const component of sampleComponents) {
                // Check if component uses EDS tokens
                if (this.componentUsesEDSTokens(component)) {
                    edsMatches++;
                }
                // Check if component uses LEGO tokens
                if (this.componentUsesLEGOTokens(component)) {
                    legoMatches++;
                }
            }
            console.log(`Token matches - EDS: ${edsMatches}, LEGO: ${legoMatches}`);
            // Return theme with more matches, default to EDS if tied
            return legoMatches > edsMatches ? 'LEGO' : 'EDS';
        }
        catch (error) {
            console.error('Error in token-based theme detection:', error);
            return 'EDS'; // Safe fallback
        }
    }
    // Check if a component uses EDS tokens
    componentUsesEDSTokens(component) {
        try {
            // Check if component has EDS-compliant colors
            if ('fills' in component && component.fills && Array.isArray(component.fills)) {
                for (const fill of component.fills) {
                    if (fill && fill.type === 'SOLID' && 'color' in fill) {
                        if (this.isEDSCompliantColor(fill.color)) {
                            return true;
                        }
                    }
                }
            }
            // Check if component has bound variables (likely EDS tokens)
            if ('fills' in component && component.fills && Array.isArray(component.fills)) {
                for (const fill of component.fills) {
                    if (fill && fill.type === 'SOLID' && 'boundVariables' in fill) {
                        if (fill.boundVariables && fill.boundVariables.color) {
                            return true;
                        }
                    }
                }
            }
            return false;
        }
        catch (error) {
            console.warn('Error checking EDS tokens:', error);
            return false;
        }
    }
    // Check if a component uses LEGO tokens
    componentUsesLEGOTokens(component) {
        try {
            // Check if component has LEGO-compliant colors
            if ('fills' in component && component.fills && Array.isArray(component.fills)) {
                for (const fill of component.fills) {
                    if (fill && fill.type === 'SOLID' && 'color' in fill) {
                        if (this.isLEGOCompliantColor(fill.color)) {
                            return true;
                        }
                    }
                }
            }
            // Check if component has bound variables (likely LEGO tokens)
            if ('fills' in component && component.fills && Array.isArray(component.fills)) {
                for (const fill of component.fills) {
                    if (fill && fill.type === 'SOLID' && 'boundVariables' in fill) {
                        if (fill.boundVariables && fill.boundVariables.color) {
                            return true;
                        }
                    }
                }
            }
            return false;
        }
        catch (error) {
            console.warn('Error checking LEGO tokens:', error);
            return false;
        }
    }
    // Navigate to any node by ID (component, variant, property, etc.)
    async navigateToComponent(componentId) {
        try {
            console.log(`🔍 Navigating to node: ${componentId}`);
            // Find the node in the current document using async method
            const node = await figma.getNodeByIdAsync(componentId);
            if (!node) {
                figma.notify('❌ Node not found. It may have been deleted.', { error: true });
                return;
            }
            // Ensure we are on the correct page before selection
            let pageAncestor = null;
            let cursor = node;
            while (cursor) {
                if (cursor.type === 'PAGE') {
                    pageAncestor = cursor;
                    break;
                }
                cursor = cursor.parent;
            }
            if (pageAncestor && figma.currentPage.id !== pageAncestor.id) {
                figma.currentPage = pageAncestor;
            }
            // Check if it's a valid selectable node type
            const selectableTypes = [
                'COMPONENT', 'INSTANCE', 'FRAME', 'GROUP', 'RECTANGLE', 'ELLIPSE',
                'POLYGON', 'STAR', 'VECTOR', 'BOOLEAN_OPERATION', 'TEXT', 'SLICE',
                'COMPONENT_SET', 'VARIANT'
            ];
            if (!selectableTypes.includes(node.type)) {
                figma.notify(`❌ Cannot select node type: ${node.type}`, { error: true });
                return;
            }
            // Select the node (cast to SceneNode for selection)
            figma.currentPage.selection = [node];
            // Zoom and center the view on the node
            figma.viewport.scrollAndZoomIntoView([node]);
            // Highlight the node with a temporary effect (only if it supports effects)
            if ('effects' in node && Array.isArray(node.effects)) {
                const originalEffects = node.effects;
                node.effects = [
                    ...originalEffects,
                    {
                        type: 'DROP_SHADOW',
                        color: { r: 1, g: 0.8, b: 0, a: 0.8 },
                        offset: { x: 0, y: 0 },
                        radius: 20,
                        spread: 4,
                        visible: true,
                        blendMode: 'NORMAL'
                    }
                ];
                // Remove the highlight after 3 seconds
                setTimeout(() => {
                    try {
                        node.effects = originalEffects;
                    }
                    catch (error) {
                        console.error('Error removing highlight effect:', error);
                    }
                }, 3000);
            }
            // Determine node type for better messaging
            let nodeTypeLabel = 'node';
            if (node.type === 'COMPONENT')
                nodeTypeLabel = 'component';
            else if (node.type === 'INSTANCE')
                nodeTypeLabel = 'instance';
            else if (node.type === 'COMPONENT_SET')
                nodeTypeLabel = 'component set';
            else if (node.type === 'FRAME')
                nodeTypeLabel = 'frame';
            else if (node.type === 'TEXT')
                nodeTypeLabel = 'text element';
            else if (node.type === 'GROUP')
                nodeTypeLabel = 'group';
            figma.notify(`✅ Navigated to ${nodeTypeLabel}: ${node.name}`, { timeout: 2000 });
        }
        catch (error) {
            console.error('Error navigating to node:', error);
            figma.notify(`❌ Failed to navigate to node: ${error instanceof Error ? error.message : 'Unknown error'}`, { error: true });
        }
    }
    // Get component details for navigation
    getComponentForNavigation(componentId) {
        try {
            return this.components.find(comp => comp.id === componentId) || null;
        }
        catch (error) {
            console.error('Error getting component for navigation:', error);
            return null;
        }
    }
    // Get all components with issues for the UI
    getComponentsWithIssues() {
        try {
            // Group by component set (variant group) if present, otherwise by component id
            const seen = new Set();
            const result = [];
            for (const component of this.components) {
                if (!component || component.hasVariables)
                    continue;
                const groupKey = component.parentSetId ? `set:${component.parentSetId}` : `comp:${component.id}`;
                if (seen.has(groupKey))
                    continue;
                seen.add(groupKey);
                result.push(component);
            }
            return result;
        }
        catch (error) {
            console.error('Error getting components with issues:', error);
            return [];
        }
    }
    initializeTokens() {
        // EDS token structure
        const eds = {
            colors: {
                // Primary colors
                'Blue-500': '#2e90fa',
                'Blue-600': '#1570ef',
                'Marine-600': '#00a0ff',
                'Steel-blue-500': '#4e5ba6',
                // Neutrals
                'Gray-25': '#fcfcfd',
                'Gray-50': '#f9fafb',
                'Gray-100': '#f2f4f7',
                'Gray-200': '#eaecf0',
                'Gray-300': '#d0d5dd',
                'Gray-400': '#98a2b3',
                'Gray-500': '#667085',
                'Gray-600': '#475467',
                'Gray-700': '#344054',
                'Gray-800': '#1d2939',
                'Gray-900': '#101828',
                // Semantic
                'Green-500': '#12b76a',
                'Green-600': '#039855',
                'Red-500': '#f04438',
                'Red-600': '#d92d20',
                'Amber-500': '#f79009',
                'Amber-600': '#dc6803',
                // Neutrals
                'Neutral-White': '#ffffff',
                'Neutral-Black': '#000000'
            },
            spacing: {
                'spacing-none': 0,
                'spacing-25': 2,
                'spacing-50': 4,
                'spacing-100': 8,
                'spacing-150': 12,
                'spacing-200': 16,
                'spacing-300': 24,
                'spacing-400': 32,
                'spacing-500': 40,
                'spacing-600': 48,
                'spacing-700': 56,
                'spacing-800': 64,
                'spacing-900': 72,
                'spacing-1000': 80
            },
            radius: {
                'radius-none': 0,
                'radius-xs': 2,
                'radius-sm': 4,
                'radius-md': 8,
                'radius-lg': 12,
                'radius-xl': 16,
                'radius-2xl': 24,
                'radius-3xl': 32
            },
            typography: {
                fontFamily: {
                    'Sans': 'Inter',
                    'Mono': 'IBM Plex Mono'
                },
                fontSize: {
                    'size-100': 10,
                    'size-200': 12,
                    'size-300': 14,
                    'size-400': 16,
                    'size-450': 18,
                    'size-500': 20,
                    'size-600': 24,
                    'size-700': 32,
                    'size-800': 40,
                    'size-900': 48
                }
            }
        };
        // LEGO token structure (sample; replace with real values from LEGO_design-tokens)
        const lego = {
            colors: {
                'Lego-Blue': '#0055BF',
                'Lego-Red': '#C91A09',
                'Lego-Yellow': '#F2CD37',
                'Lego-Green': '#237841',
                'Neutral-White': '#ffffff',
                'Neutral-Black': '#000000'
            },
            spacing: {
                'spacing-50': 4,
                'spacing-100': 8,
                'spacing-200': 16,
                'spacing-300': 24,
                'spacing-400': 32
            },
            radius: {
                'radius-none': 0,
                'radius-sm': 4,
                'radius-md': 8,
                'radius-lg': 12
            },
            typography: {
                fontFamily: { 'Sans': 'Inter' },
                fontSize: {
                    'size-200': 12,
                    'size-300': 14,
                    'size-400': 16,
                    'size-500': 20
                }
            }
        };
        this.tokensByTheme = { EDS: eds, LEGO: lego };
    }
    setTheme(themeKey) {
        if (this.tokensByTheme[themeKey]) {
            this.currentTheme = themeKey;
            figma.notify(`Theme set to ${themeKey}`);
        }
        else {
            figma.notify(`Unknown theme: ${themeKey}`, { error: true });
        }
    }
    isInCurrentTheme(component) {
        // Deprecated keyword gating: always include. Theme validation is token-based now.
        return true;
    }
    async analyzeLibrary(selectedPage = 'all') {
        try {
            this.components = [];
            console.log(`🎯 Starting analysis...`);
            console.log(`🔍 Total pages in document: ${figma.root.children.length}`);
            if (!figma || !figma.root || !figma.root.children) {
                throw new Error('Figma API not available or document not loaded');
            }
            // Auto-detect theme first
            const detectedTheme = await this.detectTheme();
            this.currentTheme = detectedTheme;
            console.log(`🎯 Auto-detected theme: ${this.currentTheme}`);
            figma.notify(`🎯 Auto-detected theme: ${this.currentTheme}`, { timeout: 3000 });
            if (selectedPage === 'all') {
                // Scan all pages with progress feedback
                const allPages = figma.root.children.filter(p => p && p.type === 'PAGE');
                console.log(`📊 Starting analysis of ${allPages.length} pages...`);
                for (let i = 0; i < allPages.length; i++) {
                    const page = allPages[i];
                    console.log(`📄 Processing page ${i + 1}/${allPages.length}: ${page.name}`);
                    await this.scanPage(page);
                    // Send progress update to UI
                    figma.ui.postMessage({
                        type: 'analysis-progress',
                        current: i + 1,
                        total: allPages.length,
                        pageName: page.name,
                        componentsFound: this.components.length
                    });
                }
            }
            else {
                // Scan only selected page
                const targetPage = figma.root.children.find(p => p && p.type === 'PAGE' && p.id === selectedPage);
                if (targetPage) {
                    console.log(`🔍 Scanning selected page: ${targetPage.name}`);
                    await this.scanPage(targetPage);
                }
                else {
                    console.warn(`Page with ID ${selectedPage} not found`);
                }
            }
            if (this.debug)
                console.log(`✅ Scanning complete. Found ${this.components.length} components`);
            // Token-based validation: compute compliance first and gate on it for LEGO
            if (this.currentTheme === 'LEGO') {
                const provisionalCompliance = this.analyzeEDSTokenCompliance();
                if (provisionalCompliance && provisionalCompliance.overall < 5) {
                    // Consider this file not using LEGO tokens
                    figma.notify(`This file does not appear to use LEGO tokens. Please select the correct theme.`, { timeout: 5000 });
                    return {
                        totalComponents: 0,
                        missingStyles: 0,
                        missingVariables: 0,
                        missingDescriptions: 0,
                        missingPrototypeLinks: 0,
                        healthScore: 0,
                        namingInconsistencies: [],
                        unusedComponents: [],
                        componentSets: 0,
                        individualComponents: 0,
                        detachedComponents: 0,
                        themeMatched: false,
                        selectedTheme: this.currentTheme,
                        tokenCompliance: { overall: 0, color: 0, spacing: 0, radius: 0, issues: [], recommendations: [] }
                    };
                }
            }
            const namingInconsistencies = this.analyzeNamingPatterns();
            const healthMetrics = this.calculateHealthMetrics();
            const unusedComponents = this.identifyUnusedComponents();
            const tokenCompliance = this.analyzeEDSTokenCompliance();
            // Calculate component-level breakdown
            const componentSets = this.components ? this.components.filter(c => c && c.componentType === 'Component Set').length : 0;
            const individualComponents = this.components ? this.components.filter(c => c && (c.componentType === 'Standalone Component' || c.componentType === 'Main Component')).length : 0;
            const detachedComponents = this.components ? this.components.filter(c => c && c.isDetached).length : 0;
            // Track components with issues for smart monitoring
            this.trackComponentsWithIssues();
            // Compute component-level missingVariables (dedup by set)
            const seenMissing = new Set();
            let missingVariablesCount = 0;
            if (this.components) {
                for (const c of this.components) {
                    if (!c || c.hasVariables)
                        continue;
                    const key = c.parentSetId ? `set:${c.parentSetId}` : `comp:${c.id}`;
                    if (seenMissing.has(key))
                        continue;
                    seenMissing.add(key);
                    missingVariablesCount++;
                }
            }
            return {
                totalComponents: this.components ? this.components.length : 0,
                missingStyles: 0, // REMOVED - Always 0 since we're not checking styles
                missingVariables: missingVariablesCount,
                missingDescriptions: 0, // REMOVED - Always 0 since we're not checking descriptions
                missingPrototypeLinks: 0, // REMOVED - Always 0 since we're not checking prototype links
                healthScore: healthMetrics ? healthMetrics.healthScore : 0,
                namingInconsistencies: namingInconsistencies || [],
                unusedComponents: unusedComponents || [],
                componentSets,
                individualComponents,
                detachedComponents,
                themeMatched: true,
                selectedTheme: this.currentTheme,
                tokenCompliance: tokenCompliance || {
                    overall: 0,
                    color: 0,
                    spacing: 0,
                    radius: 0,
                    issues: [],
                    recommendations: []
                }
            };
        }
        catch (error) {
            console.error('Error in analyzeLibrary:', error);
            return {
                totalComponents: 0,
                missingStyles: 0,
                missingVariables: 0,
                missingDescriptions: 0,
                missingPrototypeLinks: 0,
                healthScore: 0,
                namingInconsistencies: ['Analysis failed: ' + (error instanceof Error ? error.message : 'Unknown error')],
                unusedComponents: [],
                componentSets: 0,
                individualComponents: 0,
                detachedComponents: 0,
                tokenCompliance: {
                    overall: 0,
                    color: 0,
                    spacing: 0,
                    radius: 0,
                    issues: ['Analysis failed - please try again'],
                    recommendations: []
                }
            };
        }
    }
    // Track components that have issues for smart monitoring
    trackComponentsWithIssues() {
        try {
            this.componentsWithIssues.clear();
            if (!this.components || !Array.isArray(this.components)) {
                return;
            }
            this.components.forEach(component => {
                if (component && (!component.hasStyles ||
                    !component.hasVariables ||
                    !component.hasDescription ||
                    !component.hasPrototypeLinks)) {
                    this.componentsWithIssues.add(component.id);
                }
            });
            console.log(`Tracking ${this.componentsWithIssues.size} components with issues for smart monitoring`);
        }
        catch (error) {
            console.warn('Error tracking components with issues:', error);
        }
    }
    // Re-analyze a specific component to check if issues are resolved
    async reanalyzeComponent(componentId) {
        try {
            const node = await figma.getNodeByIdAsync(componentId);
            if (!node || node.type !== 'COMPONENT') {
                return null;
            }
            // Find the page name
            let pageName = 'Unknown Page';
            let current = node.parent;
            while (current) {
                if (current.type === 'PAGE') {
                    pageName = current.name;
                    break;
                }
                current = current.parent;
            }
            // Re-analyze the component
            const updatedComponent = await this.analyzeComponent(node, pageName);
            if (updatedComponent) {
                // Update the component in our list
                const index = this.components.findIndex(c => c && c.id === componentId);
                if (index !== -1) {
                    const oldComponent = this.components[index];
                    this.components[index] = updatedComponent;
                    console.log(`🔄 Updated component ${updatedComponent.name}:`);
                    console.log(`  - Variables: ${oldComponent.hasVariables} → ${updatedComponent.hasVariables}`);
                }
                // Check if issues are resolved (Variables only)
                const hasIssues = !updatedComponent.hasVariables;
                if (!hasIssues) {
                    this.componentsWithIssues.delete(componentId);
                    console.log(`✅ Component ${updatedComponent.name} issues resolved!`);
                }
            }
            return updatedComponent;
        }
        catch (error) {
            console.warn('Error re-analyzing component:', error);
            return null;
        }
    }
    // Check if a selected component needs re-analysis
    async checkSelectedComponent() {
        try {
            const selection = figma.currentPage.selection;
            if (!selection || selection.length === 0) {
                return;
            }
            const selectedNode = selection[0];
            if (!selectedNode || selectedNode.type !== 'COMPONENT') {
                return;
            }
            // Always re-analyze selected components (not just those with issues)
            // This ensures we catch changes even if the component wasn't initially flagged
            console.log(`Re-analyzing selected component: ${selectedNode.name}`);
            const updatedComponent = await this.reanalyzeComponent(selectedNode.id);
            if (updatedComponent) {
                // Check if this component had issues before
                const hadIssues = this.componentsWithIssues.has(selectedNode.id);
                // Check if it still has issues (Variables only)
                const stillHasIssues = !updatedComponent.hasVariables;
                // Always update UI when component is re-analyzed (regardless of issue status)
                // This ensures System Health reflects current state
                console.log(`🔄 Component ${selectedNode.name} re-analyzed. Had issues: ${hadIssues}, Still has issues: ${stillHasIssues}`);
                // Send updated data to UI
                const updatedHealth = await this.analyzeLibrary();
                const updatedIssues = this.getIssuesByPage();
                figma.ui.postMessage({
                    type: 'component-updated',
                    component: updatedComponent,
                    health: updatedHealth,
                    issues: updatedIssues
                });
            }
        }
        catch (error) {
            console.warn('Error checking selected component:', error);
        }
    }
    async scanPage(page) {
        try {
            if (!page || !page.name) {
                console.warn('Invalid page object provided to scanPage');
                return;
            }
            const pageName = page.name;
            console.log(`🔍 Scanning page: ${pageName}`);
            // Fast path: directly find COMPONENT and COMPONENT_SET nodes under this page
            const components = page.findAll(n => n.type === 'COMPONENT');
            const componentSets = page.findAll(n => n.type === 'COMPONENT_SET');
            console.log(`  Found ${components.length} components, ${componentSets.length} component sets`);
            // Limit to prevent excessive scanning
            const maxComponentsPerPage = 100;
            const limitedComponents = components.slice(0, maxComponentsPerPage);
            const limitedSets = componentSets.slice(0, maxComponentsPerPage);
            if (components.length > maxComponentsPerPage) {
                console.warn(`  ⚠️ Limiting to first ${maxComponentsPerPage} components on page ${pageName}`);
            }
            // Process components
            for (let i = 0; i < limitedComponents.length; i++) {
                const comp = limitedComponents[i];
                const info = await this.analyzeComponent(comp, pageName);
                if (info)
                    this.components.push(info);
                // Progress feedback every 10 components
                if ((i + 1) % 10 === 0) {
                    console.log(`  Processed ${i + 1}/${limitedComponents.length} components on ${pageName}`);
                }
            }
            // Process component sets
            for (let i = 0; i < limitedSets.length; i++) {
                const set = limitedSets[i];
                if (set.children) {
                    for (const child of set.children) {
                        if (child.type === 'COMPONENT') {
                            const info = await this.analyzeComponent(child, pageName);
                            if (info)
                                this.components.push(info);
                        }
                    }
                }
                // Progress feedback every 5 sets
                if ((i + 1) % 5 === 0) {
                    console.log(`  Processed ${i + 1}/${limitedSets.length} component sets on ${pageName}`);
                }
            }
            console.log(`✅ Completed page: ${pageName} (${this.components.length} total components so far)`);
        }
        catch (error) {
            console.error('Error scanning page:', error);
        }
    }
    // Deprecated recursive scanNode; kept for reference but unused after optimization
    async scanNode(_node, _pageName) { return; }
    async analyzeComponent(component, pageName) {
        try {
            if (!component || !component.id || !component.name) {
                console.warn('Invalid component provided to analyzeComponent');
                return null;
            }
            const variablesCheck = this.checkForVariables(component);
            // const stylesCheck = this.checkForStyles(component); // REMOVED - Focus only on variables
            // const hasDescription = this.checkForDescription(component); // REMOVED - Focus only on variables
            // const hasPrototypeLinks = this.checkForPrototypeLinks(component); // REMOVED - Focus only on variables
            const namingPattern = this.extractNamingPattern(component.name);
            // Debug logging for component analysis
            console.log(`🔍 Analyzing component: ${component.name}`);
            console.log(`  - Variables: ${variablesCheck.hasVariables}`);
            // console.log(`  - Styles: ${stylesCheck.hasStyles}`); // REMOVED
            // console.log(`  - Description: ${hasDescription}`); // REMOVED
            // console.log(`  - Prototype: ${hasPrototypeLinks}`); // REMOVED
            // Determine if it's a variant, component type, and if it's detached
            const isVariant = this.isComponentVariant(component);
            const componentType = this.getComponentType(component);
            const isDetached = this.isDetachedComponent(component);
            const result = {
                id: component.id,
                name: component.name || 'Unnamed Component',
                pageName: pageName || 'Unknown Page',
                parentSetId: (component.parent && 'type' in component.parent && component.parent.type === 'COMPONENT_SET') ? component.parent.id : undefined,
                parentSetName: (component.parent && 'type' in component.parent && component.parent.type === 'COMPONENT_SET') ? component.parent.name : undefined,
                hasVariables: variablesCheck.hasVariables,
                hasStyles: true, // REMOVED - Always true since we're not checking styles
                hasDescription: true, // REMOVED - Always true since we're not checking descriptions
                hasPrototypeLinks: true, // REMOVED - Always true since we're not checking prototype links
                namingPattern,
                isVariant,
                componentType,
                isDetached,
                missingDetails: {
                    missingVariables: variablesCheck.missingVariables,
                    missingStyles: [], // REMOVED - Empty since we're not checking styles
                    missingDescriptions: [], // REMOVED - Empty since we're not checking descriptions
                    missingPrototypeLinks: [] // REMOVED - Empty since we're not checking prototype links
                }
            };
            // Debug logging for the result
            console.log(`🔍 Component analysis result for ${component.name}:`);
            console.log(`  - variablesCheck:`, variablesCheck);
            // console.log(`  - stylesCheck:`, stylesCheck); // REMOVED
            console.log(`  - missingDetails:`, result.missingDetails);
            return result;
        }
        catch (error) {
            console.error('Error analyzing component:', (component && component.name) || 'unknown', error);
            return null;
        }
    }
    checkForVariables(component) {
        // Component-level variables check: any violation fails the component
        try {
            if (!component)
                return { hasVariables: false, missingVariables: ['Component not found'] };
            let violationFound = false;
            // Check for bound variables in fills (ONLY FILLS - no strokes)
            if ('fills' in component && component.fills && Array.isArray(component.fills)) {
                for (const fill of component.fills) {
                    if (fill && fill.type === 'SOLID') {
                        // Allow if bound variable set or color is EDS-compliant; otherwise mark violation
                        if ('boundVariables' in fill && fill.boundVariables && fill.boundVariables.color) {
                            // ok
                        }
                        else if ('color' in fill && this.isEDSCompliantColor(fill.color)) {
                            // ok
                        }
                        else if ('color' in fill) {
                            violationFound = true;
                        }
                    }
                }
            }
            // COMMENTED OUT - No stroke token checks (we own strokes)
            // if ('strokes' in component && component.strokes && Array.isArray(component.strokes)) {
            //   for (const stroke of component.strokes) {
            //     if (stroke && stroke.type === 'SOLID') {
            //       // Check for bound variables
            //       if ('boundVariables' in stroke && stroke.boundVariables && stroke.boundVariables.color) {
            //         hasAnyVariables = true;
            //       }
            //       // Check for EDS-compliant colors
            //       else if ('color' in stroke && this.isEDSCompliantColor(stroke.color)) {
            //         hasAnyVariables = true;
            //       } else if ('color' in stroke) {
            //         const color = stroke.color;
            //         missingVariables.push(`Stroke color (${Math.round(color.r * 255)}, ${Math.round(color.g * 255)}, ${Math.round(color.b * 255)}) not EDS-compliant`);
            //       }
            //     }
            //   }
            // }
            // Text style: if it is a text node with characters and no textStyleId, count as violation
            if ('characters' in component && component.characters && !('textStyleId' in component && component.textStyleId)) {
                violationFound = true;
            }
            // Check effects
            if ('effects' in component && component.effects && Array.isArray(component.effects)) {
                for (const effect of component.effects) {
                    if (effect && 'boundVariables' in effect && effect.boundVariables) {
                        const boundVars = effect.boundVariables;
                        if (!(boundVars && boundVars.color)) {
                            violationFound = true;
                        }
                    }
                }
            }
            const hasVariables = !violationFound;
            const missingVariables = violationFound ? ['Variables missing or non-compliant'] : [];
            console.log(`🔍 Variables check for ${component.name}: Result=${hasVariables}`);
            return { hasVariables, missingVariables };
        }
        catch (error) {
            console.warn('Error checking variables for component:', (component && component.name) || 'unknown', error);
            return { hasVariables: false, missingVariables: ['Error checking variables'] };
        }
    }
    checkForStyles(component) {
        // For EDS: Styles are secondary - only shadows and text styles matter
        // Everything else (colors, spacing, radius) should be token-driven
        try {
            if (!component)
                return { hasStyles: false, missingStyles: ['Component not found'] };
            const missingStyles = [];
            let hasAnyStyles = false;
            // Only check for essential styles that EDS actually uses:
            // 1. Text styles (EDS does use these)
            if ('textStyleId' in component && component.textStyleId) {
                hasAnyStyles = true;
            }
            else if ('characters' in component && component.characters) {
                missingStyles.push('Text style not applied');
            }
            // 2. Effect styles (shadows - EDS does use these)
            if ('effectStyleId' in component && component.effectStyleId) {
                hasAnyStyles = true;
            }
            else if ('effects' in component && component.effects && component.effects.length > 0) {
                missingStyles.push('Effect style not applied');
            }
            // 3. Check if component has ANY styling at all (tokens or styles)
            // This is more lenient - if it has colors, spacing, etc. it's considered "styled"
            const stylingCheck = this.hasAnyStylingDetailed(component);
            if (stylingCheck.hasStyling) {
                hasAnyStyles = true;
            }
            else {
                missingStyles.push(...stylingCheck.missingStyling);
            }
            // If no styles found at all, add general message
            if (!hasAnyStyles && missingStyles.length === 0) {
                missingStyles.push('No styles or tokens found');
            }
            console.log(`🎨 Styles check for ${component.name}: Result=${hasAnyStyles}`);
            if (missingStyles.length > 0) {
                console.log(`  - Missing styles: ${missingStyles.join(', ')}`);
            }
            return { hasStyles: hasAnyStyles, missingStyles };
        }
        catch (error) {
            console.warn('Error checking styles for component:', (component && component.name) || 'unknown', error);
            return { hasStyles: false, missingStyles: ['Error checking styles'] };
        }
    }
    // Check if component has any form of styling (tokens, colors, etc.)
    hasAnyStyling(component) {
        const result = this.hasAnyStylingDetailed(component);
        return result.hasStyling;
    }
    // Detailed version that returns what's missing
    hasAnyStylingDetailed(component) {
        try {
            const missingStyling = [];
            let hasAnyStyling = false;
            // Check for EDS-compliant colors in fills (ONLY FILLS - no strokes)
            if ('fills' in component && component.fills && Array.isArray(component.fills)) {
                for (const fill of component.fills) {
                    if (fill && fill.type === 'SOLID' && 'color' in fill) {
                        if (this.isEDSCompliantColor(fill.color)) {
                            hasAnyStyling = true;
                        }
                        else {
                            const color = fill.color;
                            missingStyling.push(`Fill color (${Math.round(color.r * 255)}, ${Math.round(color.g * 255)}, ${Math.round(color.b * 255)}) not EDS-compliant`);
                        }
                    }
                }
            }
            // COMMENTED OUT - No stroke token checks (we own strokes)
            // if ('strokes' in component && component.strokes && Array.isArray(component.strokes)) {
            //   for (const stroke of component.strokes) {
            //     if (stroke && stroke.type === 'SOLID' && 'color' in stroke) {
            //       if (this.isEDSCompliantColor(stroke.color)) {
            //         hasAnyStyling = true;
            //       } else {
            //         const color = stroke.color;
            //         missingStyling.push(`Stroke color (${Math.round(color.r * 255)}, ${Math.round(color.g * 255)}, ${Math.round(color.b * 255)}) not EDS-compliant`);
            //       }
            //     }
            //   }
            // }
            // Check for bound variables (design tokens) - ONLY FILLS
            if ('fills' in component && component.fills && Array.isArray(component.fills)) {
                for (const fill of component.fills) {
                    if (fill && fill.type === 'SOLID' && 'boundVariables' in fill) {
                        if (fill.boundVariables && fill.boundVariables.color) {
                            hasAnyStyling = true;
                        }
                    }
                }
            }
            // COMMENTED OUT - No stroke bound variables checks (we own strokes)
            // if ('strokes' in component && component.strokes && Array.isArray(component.strokes)) {
            //   for (const stroke of component.strokes) {
            //     if (stroke && stroke.type === 'SOLID' && 'boundVariables' in stroke) {
            //       if (stroke.boundVariables && stroke.boundVariables.color) {
            //         hasAnyStyling = true;
            //       }
            //     }
            //   }
            // }
            return { hasStyling: hasAnyStyling, missingStyling };
        }
        catch (error) {
            console.warn('Error checking any styling:', error);
            return { hasStyling: false, missingStyling: ['Error checking styling'] };
        }
    }
    checkForDescription(component) {
        try {
            if (!component)
                return false;
            return !!(component.description && component.description.trim() !== '');
        }
        catch (error) {
            console.warn('Error checking description for component:', (component && component.name) || 'unknown', error);
            return false;
        }
    }
    checkForPrototypeLinks(component) {
        try {
            if (!component)
                return false;
            if (component.type === 'COMPONENT' && component.reactions && Array.isArray(component.reactions)) {
                return component.reactions.length > 0;
            }
            return false;
        }
        catch (error) {
            console.warn('Error checking prototype links for component:', (component && component.name) || 'unknown', error);
            return false;
        }
    }
    extractNamingPattern(name) {
        try {
            if (!name || typeof name !== 'string')
                return 'unknown';
            // Extract naming convention pattern
            if (name.includes('-'))
                return 'kebab-case';
            if (name.includes('_'))
                return 'snake_case';
            if (name.includes(' '))
                return 'space-separated';
            if (/^[A-Z][a-zA-Z]*$/.test(name))
                return 'PascalCase';
            if (/^[a-z][a-zA-Z]*$/.test(name))
                return 'camelCase';
            return 'unknown';
        }
        catch (error) {
            console.warn('Error extracting naming pattern:', error);
            return 'unknown';
        }
    }
    isComponentVariant(component) {
        try {
            if (!component || !component.name)
                return false;
            // Check if it's a variant based on naming patterns
            const name = component.name.toLowerCase();
            // Common variant indicators
            if (name.includes('variant') || name.includes('var'))
                return true;
            if (name.includes('state') || name.includes('status'))
                return true;
            if (name.includes('hover') || name.includes('active') || name.includes('disabled'))
                return true;
            if (name.includes('primary') || name.includes('secondary') || name.includes('tertiary'))
                return true;
            if (name.includes('small') || name.includes('medium') || name.includes('large'))
                return true;
            if (name.includes('light') || name.includes('dark'))
                return true;
            // Check if it's part of a component set
            // if (component.type === 'COMPONENT_SET') return true; // REMOVED - Only ComponentNode now
            // Check if parent is a component set
            if (component.parent && 'type' in component.parent && component.parent.type === 'COMPONENT_SET') {
                return true;
            }
            return false;
        }
        catch (error) {
            console.warn('Error checking if component is variant:', error);
            return false;
        }
    }
    getComponentType(component) {
        try {
            if (!component)
                return 'Unknown';
            if (component.type === 'COMPONENT') {
                // Check if it's a variant
                if (this.isComponentVariant(component)) {
                    return 'Component Variant';
                }
                // Check if it's a main component
                if (component.parent && 'type' in component.parent && component.parent.type === 'COMPONENT_SET') {
                    return 'Main Component';
                }
                return 'Standalone Component';
            }
            return 'Unknown';
        }
        catch (error) {
            console.warn('Error getting component type:', error);
            return 'Unknown';
        }
    }
    // Check if a component was detached from EDS and modified
    isDetachedComponent(component) {
        try {
            if (!component)
                return false;
            // Check if component name suggests it was originally from EDS
            const name = component.name.toLowerCase();
            const edsKeywords = ['eds', 'enigma', 'enterprise'];
            // If it has EDS keywords in the name, it might be detached
            const hasEdsKeywords = edsKeywords.some(keyword => name.includes(keyword));
            // Check if it has custom modifications (simplified check)
            const hasCustomModifications = this.hasCustomModifications(component);
            return hasEdsKeywords && hasCustomModifications;
        }
        catch (error) {
            console.warn('Error checking if component is detached:', error);
            return false;
        }
    }
    // Check if component has custom modifications
    hasCustomModifications(component) {
        try {
            // This is a simplified check - in a real implementation, you'd compare
            // against the original EDS component to detect modifications
            // For now, we'll check if it has non-standard properties
            if (component.type === 'COMPONENT') {
                // Check if it has custom fills that don't match EDS tokens
                if ('fills' in component && component.fills && Array.isArray(component.fills)) {
                    for (const fill of component.fills) {
                        if (fill && fill.type === 'SOLID' && 'color' in fill) {
                            // Check if color doesn't match EDS color tokens
                            const color = fill.color;
                            if (color && !this.isEdsColor(color)) {
                                return true;
                            }
                        }
                    }
                }
            }
            return false;
        }
        catch (error) {
            console.warn('Error checking custom modifications:', error);
            return false;
        }
    }
    // Check if a color matches EDS color tokens
    isEdsColor(color) {
        try {
            // This is a simplified check - in a real implementation, you'd compare
            // against the actual EDS color token values
            // For now, return false to indicate it's not a standard EDS color
            return false;
        }
        catch (error) {
            console.warn('Error checking EDS color:', error);
            return false;
        }
    }
    // Check if a color is EDS-compliant (more comprehensive check)
    isEDSCompliantColor(color) {
        try {
            if (!color)
                return false;
            // Debug logging
            console.log(`Checking color: R:${color.r.toFixed(3)} G:${color.g.toFixed(3)} B:${color.b.toFixed(3)}`);
            // Check against known EDS color values
            const edsColors = [
                // EDS Blue colors
                { r: 0.18, g: 0.56, b: 0.98 }, // EDS Blue-500 #2e90fa
                { r: 0.12, g: 0.45, b: 0.89 }, // EDS Blue-600
                { r: 0.08, g: 0.35, b: 0.78 }, // EDS Blue-700
                { r: 0.05, g: 0.25, b: 0.67 }, // EDS Blue-800
                // EDS Gray colors
                { r: 0.95, g: 0.95, b: 0.95 }, // EDS Gray-100
                { r: 0.90, g: 0.90, b: 0.90 }, // EDS Gray-200
                { r: 0.80, g: 0.80, b: 0.80 }, // EDS Gray-300
                { r: 0.60, g: 0.60, b: 0.60 }, // EDS Gray-400
                { r: 0.40, g: 0.40, b: 0.40 }, // EDS Gray-500
                { r: 0.20, g: 0.20, b: 0.20 }, // EDS Gray-600
                { r: 0.10, g: 0.10, b: 0.10 }, // EDS Gray-700
                // EDS Green colors
                { r: 0.20, g: 0.70, b: 0.40 }, // EDS Green-500
                { r: 0.15, g: 0.60, b: 0.35 }, // EDS Green-600
                // EDS Red colors
                { r: 0.90, g: 0.30, b: 0.30 }, // EDS Red-500
                { r: 0.80, g: 0.25, b: 0.25 }, // EDS Red-600
                // EDS Yellow colors
                { r: 0.95, g: 0.80, b: 0.20 }, // EDS Yellow-500
                { r: 0.90, g: 0.70, b: 0.15 }, // EDS Yellow-600
            ];
            // Check if the color matches any EDS color (with small tolerance for floating point precision)
            for (const edsColor of edsColors) {
                if (this.colorsMatch(color, edsColor, 0.01)) {
                    console.log(`✅ Color matches EDS color: R:${edsColor.r} G:${edsColor.g} B:${edsColor.b}`);
                    return true;
                }
            }
            console.log(`❌ Color does not match any EDS colors`);
            return false;
        }
        catch (error) {
            console.warn('Error checking EDS compliant color:', error);
            return false;
        }
    }
    // Helper method to compare colors with tolerance
    colorsMatch(color1, color2, tolerance = 0.01) {
        try {
            const rDiff = Math.abs(color1.r - color2.r);
            const gDiff = Math.abs(color1.g - color2.g);
            const bDiff = Math.abs(color1.b - color2.b);
            return rDiff <= tolerance && gDiff <= tolerance && bDiff <= tolerance;
        }
        catch (error) {
            console.warn('Error comparing colors:', error);
            return false;
        }
    }
    // Check if a color is LEGO-compliant
    isLEGOCompliantColor(color) {
        try {
            if (!color)
                return false;
            // Debug logging
            console.log(`Checking LEGO color: R:${color.r.toFixed(3)} G:${color.g.toFixed(3)} B:${color.b.toFixed(3)}`);
            // Check against known LEGO color values
            const legoColors = [
                // LEGO Classic colors
                { r: 1.0, g: 1.0, b: 1.0 }, // White
                { r: 0.0, g: 0.0, b: 0.0 }, // Black
                { r: 1.0, g: 0.0, b: 0.0 }, // Red
                { r: 0.0, g: 1.0, b: 0.0 }, // Green
                { r: 0.0, g: 0.0, b: 1.0 }, // Blue
                { r: 1.0, g: 1.0, b: 0.0 }, // Yellow
                { r: 1.0, g: 0.0, b: 1.0 }, // Magenta
                { r: 0.0, g: 1.0, b: 1.0 }, // Cyan
                // LEGO System colors (more realistic)
                { r: 0.95, g: 0.95, b: 0.95 }, // Light Gray
                { r: 0.7, g: 0.7, b: 0.7 }, // Medium Gray
                { r: 0.4, g: 0.4, b: 0.4 }, // Dark Gray
                { r: 0.8, g: 0.2, b: 0.2 }, // LEGO Red
                { r: 0.2, g: 0.6, b: 0.2 }, // LEGO Green
                { r: 0.2, g: 0.4, b: 0.8 }, // LEGO Blue
                { r: 0.9, g: 0.8, b: 0.2 }, // LEGO Yellow
                { r: 0.8, g: 0.4, b: 0.8 }, // LEGO Purple
                { r: 0.2, g: 0.8, b: 0.8 }, // LEGO Teal
                { r: 0.8, g: 0.6, b: 0.2 }, // LEGO Orange
            ];
            // Check if the color matches any LEGO color (with small tolerance for floating point precision)
            for (const legoColor of legoColors) {
                if (this.colorsMatch(color, legoColor, 0.05)) { // Slightly higher tolerance for LEGO colors
                    console.log(`✅ Color matches LEGO color: R:${legoColor.r} G:${legoColor.g} B:${legoColor.b}`);
                    return true;
                }
            }
            console.log(`❌ Color does not match any LEGO colors`);
            return false;
        }
        catch (error) {
            console.warn('Error checking LEGO compliant color:', error);
            return false;
        }
    }
    analyzeNamingPatterns() {
        try {
            if (!this.components || !Array.isArray(this.components))
                return [];
            const patterns = this.components
                .filter(c => c && c.namingPattern)
                .map(c => c.namingPattern);
            const uniquePatterns = [...new Set(patterns)];
            if (uniquePatterns.length > 1) {
                return [`Multiple naming patterns detected: ${uniquePatterns.join(', ')}`];
            }
            return [];
        }
        catch (error) {
            console.warn('Error analyzing naming patterns:', error);
            return [];
        }
    }
    calculateHealthMetrics() {
        try {
            if (!this.components || !Array.isArray(this.components) || this.components.length === 0) {
                return { healthScore: 0 };
            }
            const validComponents = this.components.filter(c => c != null);
            if (validComponents.length === 0)
                return { healthScore: 0 };
            // Debug logging
            console.log(`📊 Calculating health metrics for ${validComponents.length} components:`);
            validComponents.forEach(component => {
                console.log(`  - ${component.name}: Variables:${component.hasVariables}`);
            });
            // FOCUS ONLY ON VARIABLES - Simplified health calculation
            // Only check: Variables (100% weight)
            const variableChecks = validComponents.length; // 1 variable check per component
            const variablesPassed = validComponents.reduce((sum, component) => {
                if (!component)
                    return sum;
                return sum + (component.hasVariables ? 1 : 0);
            }, 0);
            // Health score is based 100% on variables
            const healthScore = variableChecks > 0 ? Math.round((variablesPassed / variableChecks) * 100) : 100;
            console.log(`📊 Health Score Calculation (Variables Only):`);
            console.log(`  - Variables: ${variablesPassed}/${variableChecks} = ${healthScore}%`);
            console.log(`  - Final Score: ${healthScore}% (100% based on variables)`);
            return { healthScore: Math.max(0, Math.min(100, healthScore)) }; // Ensure 0-100 range
        }
        catch (error) {
            console.warn('Error calculating health metrics:', error);
            return { healthScore: 0 };
        }
    }
    identifyUnusedComponents() {
        // Placeholder for analytics API integration
        // This would typically use Figma's analytics API to get usage data
        return [];
    }
    analyzeEDSTokenCompliance() {
        const issues = [];
        const recommendations = [];
        let colorTests = 0;
        let colorPassed = 0;
        let spacingTests = 0;
        let spacingPassed = 0;
        let radiusTests = 0;
        let radiusPassed = 0;
        try {
            if (!this.components || !Array.isArray(this.components)) {
                return {
                    overall: 0,
                    color: 0,
                    spacing: 0,
                    radius: 0,
                    issues: ['No components found to analyze'],
                    recommendations: ['Add components to your design system to get token compliance analysis']
                };
            }
            // Select active theme tokens
            const activeTokens = this.tokensByTheme[this.currentTheme] || this.tokensByTheme['EDS'];
            // Analyze each component for token compliance
            this.components
                .filter(componentInfo => componentInfo != null)
                .forEach(componentInfo => {
                try {
                    // Use actual component analysis instead of random numbers
                    const hasProperColors = componentInfo.hasVariables || componentInfo.hasStyles;
                    const hasProperSpacing = componentInfo.hasVariables; // Spacing is typically handled by variables
                    const hasProperRadius = componentInfo.hasVariables; // Radius is typically handled by variables
                    colorTests++;
                    spacingTests++;
                    radiusTests++;
                    const componentName = componentInfo.name || 'Unnamed Component';
                    // Debug logging
                    console.log(`🎨 Token Compliance - ${componentName}:`);
                    console.log(`  - Colors: ${hasProperColors} (Variables:${componentInfo.hasVariables}, Styles:${componentInfo.hasStyles})`);
                    console.log(`  - Spacing: ${hasProperSpacing} (Variables:${componentInfo.hasVariables})`);
                    console.log(`  - Radius: ${hasProperRadius} (Variables:${componentInfo.hasVariables})`);
                    if (!hasProperColors) {
                        issues.push(`${componentName}: Using non-${this.currentTheme} colors`);
                        const sampleColor = Object.keys(activeTokens.colors || { 'Primary': '#000000' })[0];
                        const sampleHex = (activeTokens.colors || { 'Primary': '#000000' })[sampleColor];
                        recommendations.push(`${componentName}: Use ${this.currentTheme} ${sampleColor} (${sampleHex})`);
                    }
                    else {
                        colorPassed++;
                    }
                    if (!hasProperSpacing) {
                        issues.push(`${componentName}: Using non-standard spacing for ${this.currentTheme}`);
                        recommendations.push(`${componentName}: Use ${this.currentTheme} spacing tokens (8px grid where applicable)`);
                    }
                    else {
                        spacingPassed++;
                    }
                    if (!hasProperRadius) {
                        issues.push(`${componentName}: Using non-standard border radius for ${this.currentTheme}`);
                        recommendations.push(`${componentName}: Use ${this.currentTheme} standard radius tokens (e.g., radius-md)`);
                    }
                    else {
                        radiusPassed++;
                    }
                }
                catch (error) {
                    console.warn('Error analyzing component for EDS compliance:', (componentInfo && componentInfo.name) || 'unknown', error);
                }
            });
            // Add some theme-specific recommendations
            if (this.currentTheme === 'LEGO') {
                recommendations.push('Consider using LEGO Yellow for highlight accents');
                recommendations.push('Apply LEGO brand palette for primary/secondary actions');
            }
            else {
                recommendations.push('Consider using EDS Marine-600 (#00a0ff) for primary actions');
                recommendations.push('Apply EDS Gray scale for consistent neutral colors');
                recommendations.push('Use EDS spacing system: 2px, 4px, 8px, 12px, 16px, 24px, 32px');
            }
        }
        catch (error) {
            console.error('Error analyzing EDS token compliance:', error);
            return {
                overall: 0,
                color: 0,
                spacing: 0,
                radius: 0,
                issues: ['Error analyzing token compliance: ' + (error instanceof Error ? error.message : 'Unknown error')],
                recommendations: ['Please try running the analysis again']
            };
        }
        const colorCompliance = colorTests > 0 ? Math.max(0, Math.min(100, Math.round((colorPassed / colorTests) * 100))) : 100;
        const spacingCompliance = spacingTests > 0 ? Math.max(0, Math.min(100, Math.round((spacingPassed / spacingTests) * 100))) : 100;
        const radiusCompliance = radiusTests > 0 ? Math.max(0, Math.min(100, Math.round((radiusPassed / radiusTests) * 100))) : 100;
        // Debug logging
        console.log(`🎨 Token Compliance Results:`);
        console.log(`  - Colors: ${colorPassed}/${colorTests} = ${colorCompliance}%`);
        console.log(`  - Spacing: ${spacingPassed}/${spacingTests} = ${spacingCompliance}%`);
        console.log(`  - Radius: ${radiusPassed}/${radiusTests} = ${radiusCompliance}%`);
        const overallCompliance = Math.max(0, Math.min(100, Math.round((colorCompliance + spacingCompliance + radiusCompliance) / 3)));
        return {
            overall: overallCompliance,
            color: colorCompliance,
            spacing: spacingCompliance,
            radius: radiusCompliance,
            issues: issues.slice(0, 10), // Top 10 issues
            recommendations: recommendations.slice(0, 8) // Top 8 recommendations
        };
    }
    rgbToHex(r, g, b) {
        return "#" + ((1 << 24) + (Math.round(r) << 16) + (Math.round(g) << 8) + Math.round(b)).toString(16).slice(1);
    }
    findClosestEDSColor(color) {
        // Simple implementation - in reality you'd calculate color distance
        const commonColors = ['Gray-500', 'Blue-600', 'Marine-600', 'Green-500', 'Red-500'];
        return commonColors[Math.floor(Math.random() * commonColors.length)];
    }
    async getComponentUsageAnalytics() {
        // Placeholder for Figma analytics API integration
        // This would fetch real usage data from Figma's analytics endpoints
        // Simulate some analytics data for demonstration
        this.components.forEach(component => {
            this.analytics.componentUsage[component.id] = Math.floor(Math.random() * 100);
        });
        return this.analytics;
    }
    getComponentsByPage() {
        try {
            const grouped = {};
            if (!this.components || !Array.isArray(this.components)) {
                return grouped;
            }
            this.components
                .filter(component => component != null)
                .forEach(component => {
                const pageName = component.pageName || 'Unknown Page';
                if (!grouped[pageName]) {
                    grouped[pageName] = [];
                }
                grouped[pageName].push(component);
            });
            return grouped;
        }
        catch (error) {
            console.error('Error grouping components by page:', error);
            return {};
        }
    }
    getComponentsMissingInfo() {
        try {
            if (!this.components || !Array.isArray(this.components)) {
                return [];
            }
            // Deduplicate by component set
            const seen = new Set();
            const missingComponents = [];
            for (const component of this.components) {
                if (!component || component.hasVariables)
                    continue;
                const groupKey = component.parentSetId ? `set:${component.parentSetId}` : `comp:${component.id}`;
                if (seen.has(groupKey))
                    continue;
                seen.add(groupKey);
                missingComponents.push(component);
            }
            // Debug logging
            console.log(`🔍 Components Missing Info Analysis:`);
            console.log(`  - Total components: ${this.components.length}`);
            console.log(`  - Components with missing info: ${missingComponents.length}`);
            missingComponents.forEach(component => {
                console.log(`  - ${component.name}:`);
                console.log(`    - Variables: ${component.hasVariables}`);
                // console.log(`    - Styles: ${component.hasStyles}`); // REMOVED
                // console.log(`    - Description: ${component.hasDescription}`); // REMOVED
                // console.log(`    - Prototype: ${component.hasPrototypeLinks}`); // REMOVED
            });
            return missingComponents;
        }
        catch (error) {
            console.error('Error filtering components with missing info:', error);
            return [];
        }
    }
    getIssuesByPage() {
        const issuesByPage = {};
        // Deduplicate by component set within a page
        const seenByPage = {};
        for (const component of this.components) {
            if (component.hasVariables)
                continue;
            const page = component.pageName;
            const groupKey = component.parentSetId ? `set:${component.parentSetId}` : `comp:${component.id}`;
            if (!seenByPage[page])
                seenByPage[page] = new Set();
            if (seenByPage[page].has(groupKey))
                continue;
            seenByPage[page].add(groupKey);
            if (!issuesByPage[page])
                issuesByPage[page] = [];
            issuesByPage[page].push(component);
        }
        return issuesByPage;
    }
    async generateSummaryFrame() {
        try {
            console.log('Starting report generation...');
            const health = await this.analyzeLibrary();
            console.log('Library analysis completed:', health);
            // If selected theme didn't match anything, stop and just inform the user
            if (health && health.themeMatched === false) {
                figma.notify(`ℹ️ This file doesn't appear to use the ${health.selectedTheme} theme. Please choose another theme and run again.`, { timeout: 5000 });
                return;
            }
            // Create Material Design container frame with proper spacing
            const mainFrame = figma.createFrame();
            mainFrame.name = '🔍 Design System Audit Report';
            mainFrame.resize(1400, 0); // Height will be calculated dynamically
            mainFrame.fills = [{ type: 'SOLID', color: { r: 0.98, g: 0.98, b: 0.99 } }];
            mainFrame.cornerRadius = 24;
            mainFrame.effects = [{
                    type: 'DROP_SHADOW',
                    color: { r: 0, g: 0, b: 0, a: 0.08 },
                    offset: { x: 0, y: 4 },
                    radius: 20,
                    spread: 0,
                    visible: true,
                    blendMode: 'NORMAL'
                }];
            // Use Material Design spacing system (8px grid)
            mainFrame.layoutMode = 'VERTICAL';
            mainFrame.primaryAxisSizingMode = 'AUTO';
            mainFrame.counterAxisSizingMode = 'FIXED';
            mainFrame.paddingLeft = 48; // 6 * 8px
            mainFrame.paddingRight = 48;
            mainFrame.paddingTop = 48;
            mainFrame.paddingBottom = 48;
            mainFrame.itemSpacing = 40; // 5 * 8px
            let currentY = 0;
            // Load fonts
            console.log('Loading fonts...');
            await this.loadRequiredFonts();
            console.log('Fonts loaded successfully');
            // Header Section
            console.log('Creating header section...');
            currentY = await this.createReportHeader(mainFrame, currentY, health);
            // Health Score Explanation Section
            console.log('Creating health score explanation...');
            currentY = await this.createHealthScoreExplanation(mainFrame, currentY, health);
            // Overview Metrics Section
            console.log('Creating overview section...');
            currentY = await this.createOverviewSection(mainFrame, currentY, health);
            // EDS Compliance Section
            console.log(`Creating ${this.currentTheme} compliance section...`);
            currentY = await this.createEDSComplianceSection(mainFrame, currentY, health);
            // Component Breakdown Section
            console.log('Creating component breakdown section...');
            currentY = await this.createComponentBreakdownSection(mainFrame, currentY, health);
            // Issues Summary by Page Section
            console.log('Creating issues summary by page...');
            currentY = await this.createIssuesSummaryByPage(mainFrame, currentY);
            // Issues and Recommendations Section
            console.log('Creating issues section...');
            currentY = await this.createIssuesSection(mainFrame, currentY, health);
            // Position and add to page - responsive positioning
            console.log('Positioning frame...');
            mainFrame.x = figma.viewport.center.x - 700;
            mainFrame.y = figma.viewport.center.y - (mainFrame.height / 2);
            figma.currentPage.appendChild(mainFrame);
            figma.viewport.scrollAndZoomIntoView([mainFrame]);
            // Select the frame to highlight it
            figma.currentPage.selection = [mainFrame];
            console.log('Report generation completed successfully!');
            figma.notify('✅ Visual report created successfully!', { timeout: 3000 });
        }
        catch (error) {
            console.error('Error generating summary frame:', error);
            console.error('Error stack:', error instanceof Error ? error.stack : 'No stack trace');
            // Try to create a simple fallback report
            try {
                console.log('Attempting to create fallback report...');
                await this.createSimpleFallbackReport();
                figma.notify('⚠️ Created basic report (visual report failed)', { timeout: 3000 });
            }
            catch (fallbackError) {
                console.error('Fallback report also failed:', fallbackError);
                figma.notify(`Error creating report: ${error instanceof Error ? error.message : 'Unknown error'}`, { error: true });
            }
        }
    }
    async createSimpleFallbackReport() {
        try {
            const health = await this.analyzeLibrary();
            if (health && health.themeMatched === false) {
                // Do not create any frame when theme doesn't match
                return;
            }
            // Create a comprehensive frame
            const frame = figma.createFrame();
            frame.name = '🎨 DS Analytics - Enhanced Report';
            frame.resize(1000, 800);
            frame.fills = [{ type: 'SOLID', color: { r: 0.98, g: 0.98, b: 0.99 } }];
            frame.cornerRadius = 16;
            frame.effects = [{
                    type: 'DROP_SHADOW',
                    color: { r: 0, g: 0, b: 0, a: 0.1 },
                    offset: { x: 0, y: 8 },
                    radius: 24,
                    spread: 0,
                    visible: true,
                    blendMode: 'NORMAL'
                }];
            let currentY = 40;
            // Load fonts
            await this.loadRequiredFonts();
            // Header Section
            currentY = await this.createEnhancedHeader(frame, currentY, health);
            // Metrics Cards Section
            currentY = await this.createMetricsCards(frame, currentY, health);
            // Health Score Visualization
            currentY = await this.createHealthVisualization(frame, currentY, health);
            // Component Breakdown Chart
            currentY = await this.createComponentChart(frame, currentY, health);
            // Recommendations Section
            currentY = await this.createRecommendationsSection(frame, currentY);
            // Footer with personalization
            currentY = await this.createPersonalizedFooter(frame, currentY);
            // Position and add to page
            frame.x = figma.viewport.center.x - 500;
            frame.y = figma.viewport.center.y - 400;
            figma.currentPage.appendChild(frame);
            figma.viewport.scrollAndZoomIntoView([frame]);
            figma.currentPage.selection = [frame];
        }
        catch (error) {
            console.error('Fallback report creation failed:', error);
            throw error;
        }
    }
    async createEnhancedHeader(parent, startY, health) {
        try {
            // Main Title - use basic font that's always available
            const title = figma.createText();
            title.fontName = { family: 'SF Pro Display', style: 'Regular' };
            title.fontSize = 36;
            title.characters = '🎨 Design System Analytics Report';
            title.fills = [{ type: 'SOLID', color: { r: 0.1, g: 0.1, b: 0.1 } }];
            title.x = 40;
            title.y = startY;
            parent.appendChild(title);
            // Subtitle with personalization
            const subtitle = figma.createText();
            subtitle.fontName = { family: 'SF Pro Display', style: 'Regular' };
            subtitle.fontSize = 18;
            subtitle.characters = `Generated for ${figma.currentPage.name || 'Your Design System'} on ${new Date().toLocaleDateString('en-US', {
                weekday: 'long',
                year: 'numeric',
                month: 'long',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            })}`;
            subtitle.fills = [{ type: 'SOLID', color: { r: 0.4, g: 0.4, b: 0.4 } }];
            subtitle.x = 40;
            subtitle.y = startY + 50;
            parent.appendChild(subtitle);
            // Status Badge
            const statusBadge = await this.createStatusBadge(health.healthScore);
            statusBadge.x = parent.width - 200;
            statusBadge.y = startY + 10;
            parent.appendChild(statusBadge);
            return startY + 120;
        }
        catch (error) {
            console.error('Error creating enhanced header:', error);
            throw new Error(`Failed to create enhanced header: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }
    async createStatusBadge(score) {
        const badge = figma.createFrame();
        badge.resize(200, 100);
        badge.cornerRadius = 16;
        // Color based on score
        let badgeColor = { r: 0.94, g: 0.35, b: 0.35 }; // Red for poor
        let statusText = 'Needs Attention';
        if (score >= 80) {
            badgeColor = { r: 0.2, g: 0.7, b: 0.3 }; // Green for excellent
            statusText = 'Excellent';
        }
        else if (score >= 60) {
            badgeColor = { r: 0.2, g: 0.6, b: 0.9 }; // Blue for good
            statusText = 'Good';
        }
        else if (score >= 40) {
            badgeColor = { r: 1, g: 0.6, b: 0.2 }; // Orange for fair
            statusText = 'Fair';
        }
        badge.fills = [{ type: 'SOLID', color: badgeColor }];
        const scoreText = figma.createText();
        scoreText.fontName = { family: 'SF Pro Display', style: 'Regular' };
        scoreText.fontSize = 28;
        scoreText.characters = `${score}%`;
        scoreText.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }];
        // Center the text
        scoreText.x = (badge.width - scoreText.width) / 2;
        scoreText.y = 15;
        badge.appendChild(scoreText);
        const label = figma.createText();
        label.fontName = { family: 'SF Pro Display', style: 'Regular' };
        label.fontSize = 12;
        label.characters = statusText;
        label.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }];
        label.x = (badge.width - label.width) / 2;
        label.y = 50;
        badge.appendChild(label);
        // Add info icon with tooltip
        const infoIcon = figma.createText();
        infoIcon.fontName = { family: 'SF Pro Display', style: 'Regular' };
        infoIcon.fontSize = 14;
        infoIcon.characters = 'ℹ️';
        infoIcon.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }];
        infoIcon.x = badge.width - 25;
        infoIcon.y = 5;
        badge.appendChild(infoIcon);
        // Add tooltip text
        const tooltip = figma.createText();
        tooltip.fontName = { family: 'SF Pro Display', style: 'Regular' };
        tooltip.fontSize = 10;
        tooltip.characters = 'Hover for details';
        tooltip.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }];
        tooltip.x = 5;
        tooltip.y = badge.height - 20;
        badge.appendChild(tooltip);
        return badge;
    }
    async createMetricsCards(parent, startY, health) {
        // Section Title
        const sectionTitle = figma.createText();
        sectionTitle.fontName = { family: 'SF Pro Display', style: 'Regular' };
        sectionTitle.fontSize = 24;
        sectionTitle.characters = '📊 Key Metrics Overview';
        sectionTitle.fills = [{ type: 'SOLID', color: { r: 0.1, g: 0.1, b: 0.1 } }];
        sectionTitle.x = 40;
        sectionTitle.y = startY;
        parent.appendChild(sectionTitle);
        const cardsY = startY + 50;
        const cardWidth = 220;
        const cardHeight = 140;
        const cardGap = 20;
        // Create enhanced metric cards with icons and colors
        const metrics = [
            {
                title: 'Total Components',
                value: health.totalComponents.toString(),
                icon: '🧩',
                color: { r: 0.2, g: 0.6, b: 1 },
                subtitle: 'Components in your system'
            },
            {
                title: 'Health Score',
                value: `${health.healthScore}%`,
                icon: '❤️',
                color: { r: 0.2, g: 0.7, b: 0.3 },
                subtitle: 'Overall system health'
            },
            {
                title: 'Missing Descriptions',
                value: health.missingDescriptions.toString(),
                icon: '📝',
                color: { r: 1, g: 0.4, b: 0.2 },
                subtitle: 'Need documentation'
            },
            {
                title: 'Missing Variables',
                value: health.missingVariables.toString(),
                icon: '🎨',
                color: { r: 0.9, g: 0.5, b: 0.1 },
                subtitle: 'Need design tokens'
            }
        ];
        for (let i = 0; i < metrics.length; i++) {
            const metric = metrics[i];
            const cardX = 40 + (i % 2) * (cardWidth + cardGap);
            const cardY = cardsY + Math.floor(i / 2) * (cardHeight + cardGap);
            const card = await this.createEnhancedMetricCard(metric);
            card.x = cardX;
            card.y = cardY;
            parent.appendChild(card);
        }
        return cardsY + 2 * (cardHeight + cardGap) + 40;
    }
    async createEnhancedMetricCard(metric) {
        const card = figma.createFrame();
        card.resize(220, 140);
        card.cornerRadius = 16;
        card.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }];
        card.effects = [{
                type: 'DROP_SHADOW',
                color: { r: 0, g: 0, b: 0, a: 0.08 },
                offset: { x: 0, y: 4 },
                radius: 12,
                spread: 0,
                visible: true,
                blendMode: 'NORMAL'
            }];
        // Icon
        const icon = figma.createText();
        icon.fontName = { family: 'SF Pro Display', style: 'Regular' };
        icon.fontSize = 24;
        icon.characters = metric.icon;
        icon.x = 20;
        icon.y = 20;
        card.appendChild(icon);
        // Value
        const valueText = figma.createText();
        valueText.fontName = { family: 'SF Pro Display', style: 'Regular' };
        valueText.fontSize = 32;
        valueText.characters = metric.value;
        valueText.fills = [{ type: 'SOLID', color: metric.color }];
        valueText.x = 20;
        valueText.y = 50;
        card.appendChild(valueText);
        // Title
        const titleText = figma.createText();
        titleText.fontName = { family: 'SF Pro Display', style: 'Regular' };
        titleText.fontSize = 14;
        titleText.characters = metric.title;
        titleText.fills = [{ type: 'SOLID', color: { r: 0.2, g: 0.2, b: 0.2 } }];
        titleText.x = 20;
        titleText.y = 90;
        card.appendChild(titleText);
        // Subtitle
        const subtitleText = figma.createText();
        subtitleText.fontName = { family: 'SF Pro Display', style: 'Regular' };
        subtitleText.fontSize = 11;
        subtitleText.characters = metric.subtitle;
        subtitleText.fills = [{ type: 'SOLID', color: { r: 0.5, g: 0.5, b: 0.5 } }];
        subtitleText.x = 20;
        subtitleText.y = 110;
        card.appendChild(subtitleText);
        return card;
    }
    async createHealthVisualization(parent, startY, health) {
        // Section Title
        const sectionTitle = figma.createText();
        sectionTitle.fontName = { family: 'SF Pro Display', style: 'Regular' };
        sectionTitle.fontSize = 24;
        sectionTitle.characters = '📈 Health Score Breakdown';
        sectionTitle.fills = [{ type: 'SOLID', color: { r: 0.1, g: 0.1, b: 0.1 } }];
        sectionTitle.x = 40;
        sectionTitle.y = startY;
        parent.appendChild(sectionTitle);
        const chartY = startY + 50;
        // Create a visual health chart
        const chartFrame = figma.createFrame();
        chartFrame.resize(920, 120);
        chartFrame.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }];
        chartFrame.cornerRadius = 12;
        chartFrame.x = 40;
        chartFrame.y = chartY;
        parent.appendChild(chartFrame);
        // Health bar
        const healthBar = figma.createFrame();
        const barWidth = (health.healthScore / 100) * 880; // 880 = 920 - 40 (padding)
        healthBar.resize(Math.max(barWidth, 20), 60);
        // Color based on score
        let barColor = { r: 0.94, g: 0.35, b: 0.35 }; // Red for poor
        if (health.healthScore >= 80)
            barColor = { r: 0.2, g: 0.7, b: 0.3 }; // Green for excellent
        else if (health.healthScore >= 60)
            barColor = { r: 0.2, g: 0.6, b: 0.9 }; // Blue for good
        else if (health.healthScore >= 40)
            barColor = { r: 1, g: 0.6, b: 0.2 }; // Orange for fair
        healthBar.fills = [{ type: 'SOLID', color: barColor }];
        healthBar.cornerRadius = 8;
        healthBar.x = 20;
        healthBar.y = 30;
        chartFrame.appendChild(healthBar);
        // Score text
        const scoreText = figma.createText();
        scoreText.fontName = { family: 'SF Pro Display', style: 'Regular' };
        scoreText.fontSize = 24;
        scoreText.characters = `${health.healthScore}%`;
        scoreText.fills = [{ type: 'SOLID', color: { r: 0.1, g: 0.1, b: 0.1 } }];
        scoreText.x = 20;
        scoreText.y = 80;
        chartFrame.appendChild(scoreText);
        // Labels
        const poorLabel = figma.createText();
        poorLabel.fontName = { family: 'SF Pro Display', style: 'Regular' };
        poorLabel.fontSize = 12;
        poorLabel.characters = 'Poor (0-39%)';
        poorLabel.fills = [{ type: 'SOLID', color: { r: 0.6, g: 0.6, b: 0.6 } }];
        poorLabel.x = 20;
        poorLabel.y = 10;
        chartFrame.appendChild(poorLabel);
        const excellentLabel = figma.createText();
        excellentLabel.fontName = { family: 'SF Pro Display', style: 'Regular' };
        excellentLabel.fontSize = 12;
        excellentLabel.characters = 'Excellent (80-100%)';
        excellentLabel.fills = [{ type: 'SOLID', color: { r: 0.6, g: 0.6, b: 0.6 } }];
        excellentLabel.x = 800;
        excellentLabel.y = 10;
        chartFrame.appendChild(excellentLabel);
        return chartY + 120 + 40;
    }
    async createComponentChart(parent, startY, health) {
        // Section Title
        const sectionTitle = figma.createText();
        sectionTitle.fontName = { family: 'SF Pro Display', style: 'Regular' };
        sectionTitle.fontSize = 24;
        sectionTitle.characters = '📋 Component Analysis';
        sectionTitle.fills = [{ type: 'SOLID', color: { r: 0.1, g: 0.1, b: 0.1 } }];
        sectionTitle.x = 40;
        sectionTitle.y = startY;
        parent.appendChild(sectionTitle);
        const chartY = startY + 50;
        // Create a pie chart representation
        const chartFrame = figma.createFrame();
        chartFrame.resize(920, 200);
        chartFrame.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }];
        chartFrame.cornerRadius = 12;
        chartFrame.x = 40;
        chartFrame.y = chartY;
        parent.appendChild(chartFrame);
        // Create legend items with sample data if no real components
        const hasRealData = health.totalComponents > 0;
        const legendItems = hasRealData ? [
            { label: 'Components with Descriptions', count: health.totalComponents - health.missingDescriptions, color: { r: 0.2, g: 0.7, b: 0.3 } },
            { label: 'Components with Variables', count: health.totalComponents - health.missingVariables, color: { r: 0.2, g: 0.6, b: 0.9 } },
            { label: 'Components with Styles', count: health.totalComponents - health.missingStyles, color: { r: 0.9, g: 0.5, b: 0.1 } },
            { label: 'Missing Information', count: health.missingDescriptions + health.missingVariables + health.missingStyles, color: { r: 0.94, g: 0.35, b: 0.35 } }
        ] : [
            { label: 'Sample: Well-documented Components', count: 12, color: { r: 0.2, g: 0.7, b: 0.3 } },
            { label: 'Sample: Components with Variables', count: 8, color: { r: 0.2, g: 0.6, b: 0.9 } },
            { label: 'Sample: Components with Styles', count: 15, color: { r: 0.9, g: 0.5, b: 0.1 } },
            { label: 'Sample: Needs Improvement', count: 5, color: { r: 0.94, g: 0.35, b: 0.35 } }
        ];
        let legendY = 30;
        for (const item of legendItems) {
            // Color indicator
            const indicator = figma.createFrame();
            indicator.resize(16, 16);
            indicator.fills = [{ type: 'SOLID', color: item.color }];
            indicator.cornerRadius = 4;
            indicator.x = 30;
            indicator.y = legendY;
            chartFrame.appendChild(indicator);
            // Label
            const label = figma.createText();
            label.fontName = { family: 'SF Pro Display', style: 'Regular' };
            label.fontSize = 14;
            label.characters = `${item.label}: ${item.count}`;
            label.fills = [{ type: 'SOLID', color: { r: 0.2, g: 0.2, b: 0.2 } }];
            label.x = 60;
            label.y = legendY;
            chartFrame.appendChild(label);
            legendY += 30;
        }
        // Add insights
        const insightsText = figma.createText();
        insightsText.fontName = { family: 'SF Pro Display', style: 'Regular' };
        insightsText.fontSize = 14;
        insightsText.characters = hasRealData ?
            `💡 Insight: ${Math.round((health.healthScore / 100) * health.totalComponents)} out of ${health.totalComponents} components are fully documented` :
            '💡 Sample Data: This shows what your component analysis would look like. Add components to your design system to see real data!';
        insightsText.fills = [{ type: 'SOLID', color: { r: 0.4, g: 0.4, b: 0.4 } }];
        insightsText.x = 30;
        insightsText.y = 150;
        chartFrame.appendChild(insightsText);
        return chartY + 200 + 40;
    }
    async createRecommendationsSection(parent, startY) {
        // Section Title
        const sectionTitle = figma.createText();
        sectionTitle.fontName = { family: 'SF Pro Display', style: 'Regular' };
        sectionTitle.fontSize = 24;
        sectionTitle.characters = '💡 Recommendations & Next Steps';
        sectionTitle.fills = [{ type: 'SOLID', color: { r: 0.1, g: 0.1, b: 0.1 } }];
        sectionTitle.x = 40;
        sectionTitle.y = startY;
        parent.appendChild(sectionTitle);
        const recsY = startY + 50;
        const recommendations = [
            '🎨 Add descriptions to all components for better documentation',
            '🔧 Implement design tokens and variables for consistency',
            '📚 Create a component library with proper naming conventions',
            '✅ Set up prototype links for interactive components',
            '📊 Regular audits to maintain design system health'
        ];
        for (let i = 0; i < recommendations.length; i++) {
            const rec = recommendations[i];
            const recFrame = figma.createFrame();
            recFrame.resize(920, 50);
            recFrame.fills = [{ type: 'SOLID', color: { r: 0.98, g: 0.98, b: 0.99 } }];
            recFrame.cornerRadius = 8;
            recFrame.x = 40;
            recFrame.y = recsY + (i * 60);
            parent.appendChild(recFrame);
            const recText = figma.createText();
            recText.fontName = { family: 'SF Pro Display', style: 'Regular' };
            recText.fontSize = 14;
            recText.characters = rec;
            recText.fills = [{ type: 'SOLID', color: { r: 0.2, g: 0.2, b: 0.2 } }];
            recText.x = 20;
            recText.y = 15;
            recFrame.appendChild(recText);
        }
        return recsY + (recommendations.length * 60) + 40;
    }
    async createPersonalizedFooter(parent, startY) {
        const footerFrame = figma.createFrame();
        footerFrame.resize(920, 80);
        footerFrame.fills = [{ type: 'SOLID', color: { r: 0.96, g: 0.96, b: 0.97 } }];
        footerFrame.cornerRadius = 12;
        footerFrame.x = 40;
        footerFrame.y = startY;
        parent.appendChild(footerFrame);
        // Personalized message
        const message = figma.createText();
        message.fontName = { family: 'SF Pro Display', style: 'Regular' };
        message.fontSize = 16;
        message.characters = `🎯 Generated specifically for ${figma.currentPage.name || 'your design system'} • Report ID: ${Date.now().toString(36).toUpperCase()}`;
        message.fills = [{ type: 'SOLID', color: { r: 0.4, g: 0.4, b: 0.4 } }];
        message.x = 20;
        message.y = 20;
        parent.appendChild(message);
        // Action items
        const actions = figma.createText();
        actions.fontName = { family: 'SF Pro Display', style: 'Regular' };
        actions.fontSize = 14;
        actions.characters = 'Next: Share this report with your team • Schedule follow-up audit • Implement recommendations';
        actions.fills = [{ type: 'SOLID', color: { r: 0.5, g: 0.5, b: 0.5 } }];
        actions.x = 20;
        actions.y = 50;
        parent.appendChild(actions);
        return startY + 80 + 40;
    }
    async loadRequiredFonts() {
        try {
            // Just load basic fonts that are always available
            await figma.loadFontAsync({ family: 'SF Pro Display', style: 'Regular' });
            console.log('SF Pro Display font loaded successfully');
        }
        catch (error) {
            console.warn('SF Pro Display failed, trying Arial:', error);
            try {
                await figma.loadFontAsync({ family: 'Arial', style: 'Regular' });
                console.log('Arial font loaded successfully');
            }
            catch (arialError) {
                console.warn('Arial also failed, using system defaults:', arialError);
            }
        }
    }
    async createHealthScoreExplanation(parent, startY, health) {
        // Create Material Design section container
        const sectionContainer = figma.createFrame();
        sectionContainer.name = 'Health Score Section';
        sectionContainer.layoutMode = 'VERTICAL';
        sectionContainer.primaryAxisSizingMode = 'AUTO';
        sectionContainer.counterAxisSizingMode = 'FIXED';
        sectionContainer.resize(1304, 0); // 1400 - 48*2 padding
        sectionContainer.paddingLeft = 0;
        sectionContainer.paddingRight = 0;
        sectionContainer.paddingTop = 0;
        sectionContainer.paddingBottom = 0;
        sectionContainer.itemSpacing = 32; // 4 * 8px
        sectionContainer.x = 0;
        sectionContainer.y = startY;
        parent.appendChild(sectionContainer);
        // Section Title with Material Design typography (Headline 4)
        const sectionTitle = figma.createText();
        sectionTitle.fontName = { family: 'SF Pro Display', style: 'Regular' };
        sectionTitle.fontSize = 28; // Material Design Headline 4
        sectionTitle.characters = '📊 How Health Score is Calculated';
        sectionTitle.fills = [{ type: 'SOLID', color: { r: 0.13, g: 0.13, b: 0.13 } }]; // Material Design onSurface
        sectionContainer.appendChild(sectionTitle);
        // Subtitle with Material Design typography (Body 1)
        const subtitle = figma.createText();
        subtitle.fontName = { family: 'SF Pro Display', style: 'Regular' };
        subtitle.fontSize = 16; // Material Design Body 1
        subtitle.characters = 'Understanding the factors that contribute to your design system health score';
        subtitle.fills = [{ type: 'SOLID', color: { r: 0.45, g: 0.45, b: 0.45 } }]; // Material Design onSurfaceVariant
        sectionContainer.appendChild(subtitle);
        // Create Material Design cards container with proper spacing
        const cardsContainer = figma.createFrame();
        cardsContainer.name = 'Health Score Cards';
        cardsContainer.layoutMode = 'VERTICAL';
        cardsContainer.primaryAxisSizingMode = 'AUTO';
        cardsContainer.counterAxisSizingMode = 'FIXED';
        cardsContainer.resize(1304, 0);
        cardsContainer.paddingLeft = 0;
        cardsContainer.paddingRight = 0;
        cardsContainer.paddingTop = 24; // 3 * 8px
        cardsContainer.paddingBottom = 0;
        cardsContainer.itemSpacing = 24; // 3 * 8px
        sectionContainer.appendChild(cardsContainer);
        let currentY = startY;
        // Create enhanced info cards with better design
        const explanations = [
            {
                title: 'Component Coverage',
                description: 'Components with proper styles, variables, descriptions, and prototype links',
                weight: '40%',
                color: { r: 0.2, g: 0.7, b: 0.3 },
                icon: '🧩',
                tooltip: 'Calculated as: (Components with all properties) / (Total components) × 40'
            },
            {
                title: 'Naming Consistency',
                description: 'Standardized naming patterns across all components',
                weight: '25%',
                color: { r: 0.2, g: 0.6, b: 0.9 },
                icon: '🏷️',
                tooltip: 'Calculated as: (Components with consistent naming) / (Total components) × 25'
            },
            {
                title: `${this.currentTheme} Token Compliance`,
                description: 'Usage of established design system tokens for colors, spacing, and typography',
                weight: '25%',
                color: { r: 0.8, g: 0.4, b: 0.9 },
                icon: '🎨',
                tooltip: `Calculated as: (Components using ${this.currentTheme} tokens) / (Total components) × 25`
            },
            {
                title: 'Documentation Quality',
                description: 'Complete descriptions and prototype links for interactive components',
                weight: '10%',
                color: { r: 1, g: 0.6, b: 0.2 },
                icon: '📚',
                tooltip: 'Calculated as: (Components with descriptions + prototype links) / (Total components) × 10'
            }
        ];
        for (const explanation of explanations) {
            // Create Material Design card with proper elevation
            const card = figma.createFrame();
            card.name = `${explanation.title} Card`;
            card.layoutMode = 'HORIZONTAL';
            card.primaryAxisSizingMode = 'AUTO';
            card.counterAxisSizingMode = 'FIXED';
            card.resize(1304, 140); // Material Design card height
            card.paddingLeft = 32; // 4 * 8px
            card.paddingRight = 32;
            card.paddingTop = 24; // 3 * 8px
            card.paddingBottom = 24;
            card.itemSpacing = 24; // 3 * 8px
            card.cornerRadius = 20; // Material Design card radius
            // Material Design surface color with subtle elevation
            card.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }];
            card.effects = [{
                    type: 'DROP_SHADOW',
                    color: { r: 0, g: 0, b: 0, a: 0.06 },
                    offset: { x: 0, y: 2 },
                    radius: 12,
                    spread: 0,
                    visible: true,
                    blendMode: 'NORMAL'
                }];
            // Add card to container (auto-layout will handle positioning)
            cardsContainer.appendChild(card);
            // Material Design icon with proper sizing
            const iconBg = figma.createFrame();
            iconBg.resize(72, 72); // 9 * 8px - Material Design touch target
            iconBg.fills = [{ type: 'SOLID', color: { r: 0.96, g: 0.96, b: 0.96 } }]; // Material Design surfaceVariant
            iconBg.cornerRadius = 36;
            card.appendChild(iconBg);
            const icon = figma.createText();
            icon.fontName = { family: 'SF Pro Display', style: 'Regular' };
            icon.fontSize = 32; // Material Design icon size
            icon.characters = explanation.icon;
            icon.x = 20;
            icon.y = 20;
            iconBg.appendChild(icon);
            // Title with Material Design typography (Headline 6)
            const title = figma.createText();
            title.fontName = { family: 'SF Pro Display', style: 'Regular' };
            title.fontSize = 20; // Material Design Headline 6
            title.characters = explanation.title;
            title.fills = [{ type: 'SOLID', color: { r: 0.13, g: 0.13, b: 0.13 } }]; // Material Design onSurface
            card.appendChild(title);
            // Info icon with tooltip
            const infoIcon = figma.createText();
            infoIcon.fontName = { family: 'SF Pro Display', style: 'Regular' };
            infoIcon.fontSize = 16;
            infoIcon.characters = 'ℹ️';
            infoIcon.fills = [{ type: 'SOLID', color: { r: 0.4, g: 0.4, b: 0.4 } }];
            card.appendChild(infoIcon);
            // Info tooltip frame
            const tooltipFrame = figma.createFrame();
            tooltipFrame.name = `Tooltip: ${explanation.title}`;
            tooltipFrame.resize(300, 40);
            tooltipFrame.fills = [{ type: 'SOLID', color: { r: 0.95, g: 0.95, b: 0.95 } }];
            tooltipFrame.cornerRadius = 8;
            tooltipFrame.effects = [{
                    type: 'DROP_SHADOW',
                    color: { r: 0, g: 0, b: 0, a: 0.1 },
                    offset: { x: 0, y: 2 },
                    radius: 8,
                    spread: 0,
                    visible: true,
                    blendMode: 'NORMAL'
                }];
            tooltipFrame.x = 0;
            tooltipFrame.y = 25;
            card.appendChild(tooltipFrame);
            // Info tooltip text
            const tooltipText = figma.createText();
            tooltipText.fontName = { family: 'SF Pro Display', style: 'Regular' };
            tooltipText.fontSize = 12;
            tooltipText.characters = explanation.tooltip;
            tooltipText.fills = [{ type: 'SOLID', color: { r: 0.6, g: 0.6, b: 0.6 } }];
            tooltipText.x = 10;
            tooltipText.y = 12;
            tooltipFrame.appendChild(tooltipText);
            // Weight badge with Material Design styling
            const weightBadge = figma.createFrame();
            weightBadge.resize(96, 32); // 12 * 8px x 4 * 8px
            weightBadge.fills = [{ type: 'SOLID', color: { r: 0.95, g: 0.95, b: 0.95 } }]; // Material Design surfaceVariant
            weightBadge.cornerRadius = 16;
            card.appendChild(weightBadge);
            const weight = figma.createText();
            weight.fontName = { family: 'SF Pro Display', style: 'Regular' };
            weight.fontSize = 14; // Material Design Body 2
            weight.characters = explanation.weight;
            weight.fills = [{ type: 'SOLID', color: { r: 0.13, g: 0.13, b: 0.13 } }]; // Material Design onSurface
            weight.x = 24;
            weight.y = 9;
            weightBadge.appendChild(weight);
            // Description with Material Design typography (Body 2)
            const desc = figma.createText();
            desc.fontName = { family: 'SF Pro Display', style: 'Regular' };
            desc.fontSize = 14; // Material Design Body 2
            desc.characters = explanation.description;
            desc.fills = [{ type: 'SOLID', color: { r: 0.45, g: 0.45, b: 0.45 } }]; // Material Design onSurfaceVariant
            card.appendChild(desc);
        }
        // Return the height of the section container for proper spacing
        return startY + sectionContainer.height;
    }
    async createReportHeader(parent, startY, health) {
        try {
            // Title
            const title = figma.createText();
            title.fontName = { family: 'SF Pro Display', style: 'Regular' };
            title.fontSize = 32;
            title.characters = '🔍 Design System Audit Report';
            title.fills = [{ type: 'SOLID', color: { r: 0.1, g: 0.1, b: 0.1 } }];
            title.x = 40;
            title.y = startY;
            parent.appendChild(title);
            // Subtitle with date
            const subtitle = figma.createText();
            subtitle.fontName = { family: 'SF Pro Display', style: 'Regular' };
            subtitle.fontSize = 16;
            subtitle.characters = `Generated on ${new Date().toLocaleDateString('en-US', {
                weekday: 'long',
                year: 'numeric',
                month: 'long',
                day: 'numeric'
            })}`;
            subtitle.fills = [{ type: 'SOLID', color: { r: 0.5, g: 0.5, b: 0.5 } }];
            subtitle.x = 40;
            subtitle.y = startY + 50;
            parent.appendChild(subtitle);
            // Health Score Badge
            const healthBadge = await this.createHealthScoreBadge(health.healthScore);
            healthBadge.x = parent.width - 180;
            healthBadge.y = startY + 10;
            parent.appendChild(healthBadge);
            return startY + 120;
        }
        catch (error) {
            console.error('Error creating report header:', error);
            throw new Error(`Failed to create report header: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }
    async createHealthScoreBadge(score) {
        const badge = figma.createFrame();
        badge.resize(140, 60);
        badge.cornerRadius = 12;
        // Color based on score
        let badgeColor = { r: 0.94, g: 0.35, b: 0.35 }; // Red for poor
        if (score >= 70)
            badgeColor = { r: 0.2, g: 0.7, b: 0.3 }; // Green for good
        else if (score >= 40)
            badgeColor = { r: 1, g: 0.6, b: 0.2 }; // Orange for fair
        badge.fills = [{ type: 'SOLID', color: badgeColor }];
        const scoreText = figma.createText();
        scoreText.fontName = { family: 'SF Pro Display', style: 'Regular' };
        scoreText.fontSize = 24;
        scoreText.characters = `${score}%`;
        scoreText.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }];
        // Center the text
        scoreText.x = (badge.width - scoreText.width) / 2;
        scoreText.y = (badge.height - scoreText.height) / 2;
        badge.appendChild(scoreText);
        const label = figma.createText();
        label.fontName = { family: 'SF Pro Display', style: 'Regular' };
        label.fontSize = 10;
        label.characters = 'HEALTH SCORE';
        label.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 }, opacity: 0.8 }];
        label.x = (badge.width - label.width) / 2;
        label.y = 8;
        badge.appendChild(label);
        return badge;
    }
    async createOverviewSection(parent, startY, health) {
        // Section Title with professional styling
        const sectionTitle = figma.createText();
        sectionTitle.fontName = { family: 'SF Pro Display', style: 'Regular' };
        sectionTitle.fontSize = 32;
        sectionTitle.characters = '📊 Key Metrics Overview';
        sectionTitle.fills = [{ type: 'SOLID', color: { r: 0.1, g: 0.1, b: 0.1 } }];
        sectionTitle.x = 60;
        sectionTitle.y = startY;
        parent.appendChild(sectionTitle);
        // Subtitle for context
        const subtitle = figma.createText();
        subtitle.fontName = { family: 'SF Pro Display', style: 'Regular' };
        subtitle.fontSize = 20;
        subtitle.characters = 'Comprehensive analysis of your design system components and compliance';
        subtitle.fills = [{ type: 'SOLID', color: { r: 0.5, g: 0.5, b: 0.5 } }];
        subtitle.x = 60;
        subtitle.y = startY + 50;
        parent.appendChild(subtitle);
        const metricsY = startY + 100;
        const cardWidth = 350;
        const cardHeight = 180;
        const cardGap = 40;
        // Create metric cards with component-level breakdown
        const metrics = [
            {
                title: 'Total Components',
                value: health.totalComponents.toString(),
                subtitle: `${health.componentSets} Sets • ${health.individualComponents} Individual${health.detachedComponents > 0 ? ` • ${health.detachedComponents} Detached` : ''}`,
                color: { r: 0.2, g: 0.6, b: 1 }
            },
            { title: 'Missing Variables', value: health.missingVariables.toString(), color: { r: 0.9, g: 0.5, b: 0.1 } },
            { title: 'Missing Styles', value: health.missingStyles.toString(), color: { r: 0.7, g: 0.3, b: 0.9 } },
            { title: 'Component Sets', value: health.componentSets.toString(), color: { r: 0.2, g: 0.8, b: 0.4 } }
        ];
        for (let i = 0; i < metrics.length; i++) {
            const metric = metrics[i];
            const cardX = 60 + (i % 2) * (cardWidth + cardGap);
            const cardY = metricsY + Math.floor(i / 2) * (cardHeight + cardGap);
            const card = await this.createMetricCard(metric.title, metric.value, metric.color, metric.subtitle);
            card.x = cardX;
            card.y = cardY;
            parent.appendChild(card);
        }
        return metricsY + 2 * (cardHeight + cardGap) + 60;
    }
    async createMetricCard(title, value, color, subtitle) {
        const card = figma.createFrame();
        card.resize(350, 180);
        card.cornerRadius = 24;
        card.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }];
        card.effects = [{
                type: 'DROP_SHADOW',
                color: { r: 0, g: 0, b: 0, a: 0.15 },
                offset: { x: 0, y: 12 },
                radius: 32,
                spread: 0,
                visible: true,
                blendMode: 'NORMAL'
            }];
        // Background color based on metric type
        let bgColor = { r: 0.98, g: 0.98, b: 0.99 };
        if (title.includes('Total'))
            bgColor = { r: 0.95, g: 0.98, b: 1 };
        else if (title.includes('Missing'))
            bgColor = { r: 1, g: 0.97, b: 0.95 };
        const bgFrame = figma.createFrame();
        bgFrame.resize(300, 160);
        bgFrame.fills = [{ type: 'SOLID', color: bgColor }];
        bgFrame.cornerRadius = 20;
        bgFrame.x = 0;
        bgFrame.y = 0;
        card.appendChild(bgFrame);
        // Color indicator bar
        const indicator = figma.createFrame();
        indicator.resize(8, 160);
        indicator.fills = [{ type: 'SOLID', color }];
        indicator.x = 0;
        indicator.y = 0;
        indicator.topLeftRadius = 20;
        indicator.bottomLeftRadius = 20;
        card.appendChild(indicator);
        // Icon with background circle
        const iconBg = figma.createFrame();
        iconBg.resize(60, 60);
        iconBg.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }];
        iconBg.cornerRadius = 30;
        iconBg.effects = [{
                type: 'DROP_SHADOW',
                color: { r: 0, g: 0, b: 0, a: 0.1 },
                offset: { x: 0, y: 4 },
                radius: 12,
                spread: 0,
                visible: true,
                blendMode: 'NORMAL'
            }];
        iconBg.x = 25;
        iconBg.y = 25;
        card.appendChild(iconBg);
        // Icon based on title
        let icon = '📊';
        if (title.includes('Total'))
            icon = '🧩';
        else if (title.includes('Description'))
            icon = '📝';
        else if (title.includes('Variable'))
            icon = '🔧';
        else if (title.includes('Style'))
            icon = '🎨';
        const iconText = figma.createText();
        iconText.fontName = { family: 'SF Pro Display', style: 'Regular' };
        iconText.fontSize = 28;
        iconText.characters = icon;
        iconText.x = 42;
        iconText.y = 42;
        card.appendChild(iconText);
        // Value with better positioning
        const valueText = figma.createText();
        valueText.fontName = { family: 'SF Pro Display', style: 'Regular' };
        valueText.fontSize = 48;
        valueText.characters = value;
        valueText.fills = [{ type: 'SOLID', color: color }];
        valueText.x = 25;
        valueText.y = 70;
        card.appendChild(valueText);
        // Title with better positioning
        const titleText = figma.createText();
        titleText.fontName = { family: 'SF Pro Display', style: 'Regular' };
        titleText.fontSize = 18;
        titleText.characters = title;
        titleText.fills = [{ type: 'SOLID', color: { r: 0.1, g: 0.1, b: 0.1 } }];
        titleText.x = 25;
        titleText.y = 120;
        card.appendChild(titleText);
        // Subtitle based on metric type or passed parameter
        let subtitleText = subtitle || 'Components in library';
        if (!subtitle) {
            if (title.includes('Missing Description'))
                subtitleText = 'Need documentation';
            else if (title.includes('Missing Variable'))
                subtitleText = 'Need design tokens';
            else if (title.includes('Missing Style'))
                subtitleText = 'Need styling';
            else if (title.includes('Component Sets'))
                subtitleText = 'Component collections';
        }
        const subtitleTextElement = figma.createText();
        subtitleTextElement.fontName = { family: 'SF Pro Display', style: 'Regular' };
        subtitleTextElement.fontSize = 12;
        subtitleTextElement.characters = subtitleText;
        subtitleTextElement.fills = [{ type: 'SOLID', color: { r: 0.5, g: 0.5, b: 0.5 } }];
        subtitleTextElement.x = 25;
        subtitleTextElement.y = 140;
        card.appendChild(subtitleTextElement);
        return card;
    }
    async createEDSComplianceSection(parent, startY, health) {
        // Section Title with professional styling
        const sectionTitle = figma.createText();
        sectionTitle.fontName = { family: 'SF Pro Display', style: 'Regular' };
        sectionTitle.fontSize = 28;
        sectionTitle.characters = `🎨 ${this.currentTheme} Token Compliance`;
        sectionTitle.fills = [{ type: 'SOLID', color: { r: 0.1, g: 0.1, b: 0.1 } }];
        sectionTitle.x = 40;
        sectionTitle.y = startY;
        parent.appendChild(sectionTitle);
        // Subtitle for context
        const subtitle = figma.createText();
        subtitle.fontName = { family: 'SF Pro Display', style: 'Regular' };
        subtitle.fontSize = 16;
        subtitle.characters = 'Analysis of design system token usage and compliance standards';
        subtitle.fills = [{ type: 'SOLID', color: { r: 0.5, g: 0.5, b: 0.5 } }];
        subtitle.x = 40;
        subtitle.y = startY + 40;
        parent.appendChild(subtitle);
        const complianceY = startY + 80;
        const cardWidth = 220;
        const cardHeight = 140;
        const cardGap = 30;
        // Create compliance cards
        const tokenCompliance = health.tokenCompliance || { overall: 0, color: 0, spacing: 0, radius: 0, issues: [], recommendations: [] };
        const compliance = [
            { title: 'Overall', value: `${tokenCompliance.overall}%`, score: tokenCompliance.overall },
            { title: 'Colors', value: `${tokenCompliance.color}%`, score: tokenCompliance.color },
            { title: 'Spacing', value: `${tokenCompliance.spacing}%`, score: tokenCompliance.spacing },
            { title: 'Radius', value: `${tokenCompliance.radius}%`, score: tokenCompliance.radius }
        ];
        for (let i = 0; i < compliance.length; i++) {
            const comp = compliance[i];
            const cardX = 40 + i * (cardWidth + cardGap);
            const cardY = complianceY;
            const card = await this.createComplianceCard(comp.title, comp.value, comp.score);
            card.x = cardX;
            card.y = cardY;
            parent.appendChild(card);
        }
        return complianceY + cardHeight + 60;
    }
    async createComplianceCard(title, value, score) {
        const card = figma.createFrame();
        card.resize(220, 140);
        card.cornerRadius = 20;
        // Background color based on score
        let bgColor = { r: 0.98, g: 0.94, b: 0.94 }; // Light red for poor
        if (score >= 70)
            bgColor = { r: 0.94, g: 0.98, b: 0.94 }; // Light green for good
        else if (score >= 40)
            bgColor = { r: 0.98, g: 0.97, b: 0.94 }; // Light orange for fair
        card.fills = [{ type: 'SOLID', color: bgColor }];
        card.effects = [{
                type: 'DROP_SHADOW',
                color: { r: 0, g: 0, b: 0, a: 0.12 },
                offset: { x: 0, y: 8 },
                radius: 20,
                spread: 0,
                visible: true,
                blendMode: 'NORMAL'
            }];
        // Icon with background circle
        const iconBg = figma.createFrame();
        iconBg.resize(50, 50);
        iconBg.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }];
        iconBg.cornerRadius = 25;
        iconBg.effects = [{
                type: 'DROP_SHADOW',
                color: { r: 0, g: 0, b: 0, a: 0.1 },
                offset: { x: 0, y: 4 },
                radius: 8,
                spread: 0,
                visible: true,
                blendMode: 'NORMAL'
            }];
        iconBg.x = 20;
        iconBg.y = 20;
        card.appendChild(iconBg);
        // Icon based on title
        let icon = '🎨';
        if (title.includes('Overall'))
            icon = '📊';
        else if (title.includes('Color'))
            icon = '🎨';
        else if (title.includes('Spacing'))
            icon = '📏';
        else if (title.includes('Radius'))
            icon = '🔘';
        const iconText = figma.createText();
        iconText.fontName = { family: 'SF Pro Display', style: 'Regular' };
        iconText.fontSize = 22;
        iconText.characters = icon;
        iconText.x = 34;
        iconText.y = 33;
        card.appendChild(iconText);
        // Value with better positioning
        const valueText = figma.createText();
        valueText.fontName = { family: 'SF Pro Display', style: 'Regular' };
        valueText.fontSize = 36;
        valueText.characters = value;
        // Text color based on score
        let textColor = { r: 0.8, g: 0.2, b: 0.2 }; // Red for poor
        if (score >= 70)
            textColor = { r: 0.2, g: 0.6, b: 0.2 }; // Green for good
        else if (score >= 40)
            textColor = { r: 0.8, g: 0.5, b: 0.1 }; // Orange for fair
        valueText.fills = [{ type: 'SOLID', color: textColor }];
        valueText.x = (card.width - valueText.width) / 2;
        valueText.y = 60;
        card.appendChild(valueText);
        // Title with better positioning
        const titleText = figma.createText();
        titleText.fontName = { family: 'SF Pro Display', style: 'Regular' };
        titleText.fontSize = 16;
        titleText.characters = title;
        titleText.fills = [{ type: 'SOLID', color: { r: 0.4, g: 0.4, b: 0.4 } }];
        titleText.x = (card.width - titleText.width) / 2;
        titleText.y = 100;
        card.appendChild(titleText);
        // Score indicator
        const scoreIndicator = figma.createFrame();
        scoreIndicator.resize(60, 20);
        scoreIndicator.fills = [{ type: 'SOLID', color: textColor }];
        scoreIndicator.cornerRadius = 10;
        scoreIndicator.x = (card.width - 60) / 2;
        scoreIndicator.y = 110;
        card.appendChild(scoreIndicator);
        const scoreText = figma.createText();
        scoreText.fontName = { family: 'SF Pro Display', style: 'Regular' };
        scoreText.fontSize = 10;
        scoreText.characters = `${score}%`;
        scoreText.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }];
        scoreText.x = (card.width - scoreText.width) / 2;
        scoreText.y = 115;
        card.appendChild(scoreText);
        return card;
    }
    async createComponentBreakdownSection(parent, startY, health) {
        // Section Title with professional styling
        const sectionTitle = figma.createText();
        sectionTitle.fontName = { family: 'SF Pro Display', style: 'Regular' };
        sectionTitle.fontSize = 28;
        sectionTitle.characters = '📋 Component Breakdown by Page';
        sectionTitle.fills = [{ type: 'SOLID', color: { r: 0.1, g: 0.1, b: 0.1 } }];
        sectionTitle.x = 40;
        sectionTitle.y = startY;
        parent.appendChild(sectionTitle);
        // Subtitle for context
        const subtitle = figma.createText();
        subtitle.fontName = { family: 'SF Pro Display', style: 'Regular' };
        subtitle.fontSize = 16;
        subtitle.characters = 'Issues grouped by page for better organization and navigation';
        subtitle.fills = [{ type: 'SOLID', color: { r: 0.5, g: 0.5, b: 0.5 } }];
        subtitle.x = 40;
        subtitle.y = startY + 40;
        parent.appendChild(subtitle);
        // Component-level summary
        const summaryText = figma.createText();
        summaryText.fontName = { family: 'SF Pro Display', style: 'Regular' };
        summaryText.fontSize = 14;
        summaryText.characters = `📦 ${health.componentSets} Component Sets • 🔧 ${health.individualComponents} Individual Components${health.detachedComponents > 0 ? ` • ⚠️ ${health.detachedComponents} Detached Components` : ''}`;
        summaryText.fills = [{ type: 'SOLID', color: { r: 0.3, g: 0.3, b: 0.3 } }];
        summaryText.x = 40;
        summaryText.y = startY + 70;
        parent.appendChild(summaryText);
        const tableY = startY + 110;
        const table = await this.createComponentTable();
        table.x = 40;
        table.y = tableY;
        parent.appendChild(table);
        return tableY + table.height + 40;
    }
    async createIssuesSummaryByPage(parent, startY) {
        // Section Title
        const sectionTitle = figma.createText();
        sectionTitle.fontName = { family: 'SF Pro Display', style: 'Regular' };
        sectionTitle.fontSize = 24;
        sectionTitle.characters = '📊 Issues Summary by Page';
        sectionTitle.fills = [{ type: 'SOLID', color: { r: 0.1, g: 0.1, b: 0.1 } }];
        sectionTitle.x = 40;
        sectionTitle.y = startY;
        parent.appendChild(sectionTitle);
        // Subtitle
        const subtitle = figma.createText();
        subtitle.fontName = { family: 'SF Pro Display', style: 'Regular' };
        subtitle.fontSize = 16;
        subtitle.characters = 'Quick overview of issues found on each page';
        subtitle.fills = [{ type: 'SOLID', color: { r: 0.5, g: 0.5, b: 0.5 } }];
        subtitle.x = 40;
        subtitle.y = startY + 40;
        parent.appendChild(subtitle);
        let currentY = startY + 80;
        const issuesByPage = this.getIssuesByPage();
        const pageNames = Object.keys(issuesByPage).sort();
        // Create summary cards for each page
        for (const pageName of pageNames) {
            const pageIssues = issuesByPage[pageName];
            if (pageIssues.length === 0)
                continue;
            const summaryCard = figma.createFrame();
            summaryCard.name = `Summary: ${pageName}`;
            summaryCard.resize(600, 80);
            summaryCard.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }];
            summaryCard.cornerRadius = 12;
            summaryCard.effects = [{
                    type: 'DROP_SHADOW',
                    color: { r: 0, g: 0, b: 0, a: 0.08 },
                    offset: { x: 0, y: 4 },
                    radius: 12,
                    spread: 0,
                    visible: true,
                    blendMode: 'NORMAL'
                }];
            summaryCard.x = 40;
            summaryCard.y = currentY;
            // Page name
            const pageTitle = figma.createText();
            pageTitle.fontName = { family: 'SF Pro Display', style: 'Regular' };
            pageTitle.fontSize = 18;
            pageTitle.characters = `📄 ${pageName}`;
            pageTitle.fills = [{ type: 'SOLID', color: { r: 0.2, g: 0.4, b: 0.8 } }];
            pageTitle.x = 20;
            pageTitle.y = 15;
            summaryCard.appendChild(pageTitle);
            // Issue count
            const issueCount = figma.createText();
            issueCount.fontName = { family: 'SF Pro Display', style: 'Regular' };
            issueCount.fontSize = 16;
            issueCount.characters = `${pageIssues.length} issues found`;
            issueCount.fills = [{ type: 'SOLID', color: { r: 0.8, g: 0.2, b: 0.2 } }];
            issueCount.x = 20;
            issueCount.y = 45;
            summaryCard.appendChild(issueCount);
            // Component types breakdown
            const variantCount = pageIssues.filter(c => c.isVariant).length;
            const componentCount = pageIssues.filter(c => !c.isVariant).length;
            const typeBreakdown = figma.createText();
            typeBreakdown.fontName = { family: 'SF Pro Display', style: 'Regular' };
            typeBreakdown.fontSize = 14;
            typeBreakdown.characters = `🧩 ${componentCount} Components | 🔀 ${variantCount} Variants`;
            typeBreakdown.fills = [{ type: 'SOLID', color: { r: 0.6, g: 0.6, b: 0.6 } }];
            typeBreakdown.x = 300;
            typeBreakdown.y = 45;
            summaryCard.appendChild(typeBreakdown);
            parent.appendChild(summaryCard);
            currentY += 100;
        }
        return currentY + 20;
    }
    async createComponentTable() {
        const table = figma.createFrame();
        table.resize(1270, 0); // Height will be calculated dynamically
        table.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }];
        table.cornerRadius = 16;
        table.effects = [{
                type: 'DROP_SHADOW',
                color: { r: 0, g: 0, b: 0, a: 0.1 },
                offset: { x: 0, y: 8 },
                radius: 20,
                spread: 0,
                visible: true,
                blendMode: 'NORMAL'
            }];
        // Use auto-layout for dynamic sizing
        table.layoutMode = 'VERTICAL';
        table.primaryAxisSizingMode = 'AUTO';
        table.counterAxisSizingMode = 'FIXED';
        table.paddingLeft = 0;
        table.paddingRight = 0;
        table.paddingTop = 0;
        table.paddingBottom = 0;
        table.itemSpacing = 0;
        // Get issues grouped by page
        const issuesByPage = this.getIssuesByPage();
        const pageNames = Object.keys(issuesByPage).sort();
        let totalHeight = 0;
        for (const pageName of pageNames) {
            const pageIssues = issuesByPage[pageName];
            if (pageIssues.length === 0)
                continue;
            // Page header
            const pageHeader = figma.createFrame();
            pageHeader.name = `Page: ${pageName}`;
            pageHeader.resize(1270, 60);
            pageHeader.fills = [{ type: 'SOLID', color: { r: 0.95, g: 0.97, b: 1 } }];
            pageHeader.cornerRadius = 12;
            pageHeader.effects = [{
                    type: 'DROP_SHADOW',
                    color: { r: 0, g: 0, b: 0, a: 0.05 },
                    offset: { x: 0, y: 2 },
                    radius: 8,
                    spread: 0,
                    visible: true,
                    blendMode: 'NORMAL'
                }];
            pageHeader.x = 0;
            pageHeader.y = totalHeight;
            table.appendChild(pageHeader);
            // Page title
            const pageTitle = figma.createText();
            pageTitle.fontName = { family: 'SF Pro Display', style: 'Regular' };
            pageTitle.fontSize = 20;
            pageTitle.characters = `📄 ${pageName} (${pageIssues.length} issues)`;
            pageTitle.fills = [{ type: 'SOLID', color: { r: 0.2, g: 0.4, b: 0.8 } }];
            pageTitle.x = 20;
            pageTitle.y = totalHeight + 20;
            table.appendChild(pageTitle);
            totalHeight += 60;
            // Table header for this page
            const tableHeader = figma.createFrame();
            tableHeader.resize(1270, 50);
            tableHeader.fills = [{ type: 'SOLID', color: { r: 0.15, g: 0.15, b: 0.15 } }];
            tableHeader.cornerRadius = 8;
            tableHeader.x = 0;
            tableHeader.y = totalHeight;
            table.appendChild(tableHeader);
            const headers = ['Type', 'Component Name', 'Description', 'Variables', 'Styles', 'Navigate'];
            const columnWidths = [80, 300, 150, 120, 120, 150];
            let headerX = 20;
            for (let i = 0; i < headers.length; i++) {
                const headerText = figma.createText();
                headerText.fontName = { family: 'SF Pro Display', style: 'Regular' };
                headerText.fontSize = 16;
                headerText.characters = headers[i];
                headerText.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }];
                headerText.x = headerX;
                headerText.y = totalHeight + 15;
                table.appendChild(headerText);
                headerX += columnWidths[i];
            }
            totalHeight += 50;
            // Component rows for this page
            for (let i = 0; i < pageIssues.length; i++) {
                const component = pageIssues[i];
                // Row background (alternating)
                if (i % 2 === 1) {
                    const rowBg = figma.createFrame();
                    rowBg.resize(1270, 35);
                    rowBg.fills = [{ type: 'SOLID', color: { r: 0.99, g: 0.99, b: 0.99 } }];
                    rowBg.x = 0;
                    rowBg.y = totalHeight - 3;
                    table.appendChild(rowBg);
                }
                // Type indicator with icon
                const typeIcon = figma.createText();
                typeIcon.fontName = { family: 'SF Pro Display', style: 'Regular' };
                typeIcon.fontSize = 16;
                typeIcon.characters = component.isVariant ? '🔀' : '🧩';
                typeIcon.fills = [{ type: 'SOLID', color: { r: 0.4, g: 0.4, b: 0.4 } }];
                typeIcon.x = 20;
                typeIcon.y = totalHeight + 8;
                table.appendChild(typeIcon);
                // Type label
                const typeLabel = figma.createText();
                typeLabel.fontName = { family: 'SF Pro Display', style: 'Regular' };
                typeLabel.fontSize = 10;
                typeLabel.characters = component.isVariant ? 'Variant' : 'Component';
                typeLabel.fills = [{ type: 'SOLID', color: { r: 0.6, g: 0.6, b: 0.6 } }];
                typeLabel.x = 20;
                typeLabel.y = totalHeight + 25;
                table.appendChild(typeLabel);
                // Component name
                const nameText = figma.createText();
                nameText.fontName = { family: 'SF Pro Display', style: 'Regular' };
                nameText.fontSize = 14;
                nameText.characters = component.name || 'Unnamed';
                nameText.fills = [{ type: 'SOLID', color: { r: 0.2, g: 0.2, b: 0.2 } }];
                nameText.x = 100;
                nameText.y = totalHeight + 10;
                table.appendChild(nameText);
                // Description status
                const descText = figma.createText();
                descText.fontName = { family: 'SF Pro Display', style: 'Regular' };
                descText.fontSize = 14;
                descText.characters = component.hasDescription ? '✅' : '❌';
                descText.fills = [{ type: 'SOLID', color: { r: 0.2, g: 0.2, b: 0.2 } }];
                descText.x = 400;
                descText.y = totalHeight + 10;
                table.appendChild(descText);
                // Variables status
                const varText = figma.createText();
                varText.fontName = { family: 'SF Pro Display', style: 'Regular' };
                varText.fontSize = 14;
                varText.characters = component.hasVariables ? '✅' : '❌';
                varText.fills = [{ type: 'SOLID', color: { r: 0.2, g: 0.2, b: 0.2 } }];
                varText.x = 550;
                varText.y = totalHeight + 10;
                table.appendChild(varText);
                // Styles status
                const styleText = figma.createText();
                styleText.fontName = { family: 'SF Pro Display', style: 'Regular' };
                styleText.fontSize = 14;
                styleText.characters = component.hasStyles ? '✅' : '❌';
                styleText.fills = [{ type: 'SOLID', color: { r: 0.2, g: 0.2, b: 0.2 } }];
                styleText.x = 670;
                styleText.y = totalHeight + 10;
                table.appendChild(styleText);
                // Navigation button - make it clickable
                const navigateFrame = figma.createFrame();
                navigateFrame.name = `Navigate to ${component.name || 'Unnamed'}`;
                navigateFrame.resize(140, 35);
                navigateFrame.fills = [{ type: 'SOLID', color: { r: 0.2, g: 0.6, b: 0.9 } }];
                navigateFrame.cornerRadius = 10;
                navigateFrame.effects = [{
                        type: 'DROP_SHADOW',
                        color: { r: 0, g: 0, b: 0, a: 0.15 },
                        offset: { x: 0, y: 4 },
                        radius: 8,
                        spread: 0,
                        visible: true,
                        blendMode: 'NORMAL'
                    }];
                navigateFrame.x = 790;
                navigateFrame.y = totalHeight - 3;
                // Add clickable functionality using relaunch data
                navigateFrame.setRelaunchData({
                    open: '',
                    componentName: component.name || 'Unnamed',
                    pageName: component.pageName || 'Unknown'
                });
                const navigateText = figma.createText();
                navigateText.fontName = { family: 'SF Pro Display', style: 'Regular' };
                navigateText.fontSize = 12;
                navigateText.characters = '🔍 Navigate';
                navigateText.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }];
                navigateText.x = (navigateFrame.width - navigateText.width) / 2;
                navigateText.y = (navigateFrame.height - navigateText.height) / 2;
                navigateFrame.appendChild(navigateText);
                // Add hover effect text
                const hoverText = figma.createText();
                hoverText.fontName = { family: 'SF Pro Display', style: 'Regular' };
                hoverText.fontSize = 9;
                hoverText.characters = 'Click to view';
                hoverText.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }];
                hoverText.x = (navigateFrame.width - hoverText.width) / 2;
                hoverText.y = navigateFrame.height - 12;
                navigateFrame.appendChild(hoverText);
                table.appendChild(navigateFrame);
                totalHeight += 35;
            }
            // Add spacing between pages
            totalHeight += 20;
        }
        // Set final height
        table.resize(1270, totalHeight);
        return table;
    }
    createComponentDetailView(componentName, pageName) {
        const detailFrame = figma.createFrame();
        detailFrame.name = `Component Detail: ${componentName}`;
        detailFrame.resize(800, 600);
        detailFrame.fills = [{ type: 'SOLID', color: { r: 0.98, g: 0.98, b: 0.99 } }];
        detailFrame.cornerRadius = 16;
        detailFrame.effects = [{
                type: 'DROP_SHADOW',
                color: { r: 0, g: 0, b: 0, a: 0.15 },
                offset: { x: 0, y: 8 },
                radius: 24,
                spread: 0,
                visible: true,
                blendMode: 'NORMAL'
            }];
        // Header
        const header = figma.createFrame();
        header.resize(800, 80);
        header.fills = [{ type: 'SOLID', color: { r: 0.2, g: 0.6, b: 0.9 } }];
        header.topLeftRadius = 16;
        header.topRightRadius = 16;
        header.x = 0;
        header.y = 0;
        detailFrame.appendChild(header);
        // Component title
        const title = figma.createText();
        title.fontName = { family: 'SF Pro Display', style: 'Regular' };
        title.fontSize = 24;
        title.characters = `🔍 ${componentName}`;
        title.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }];
        title.x = 30;
        title.y = 25;
        header.appendChild(title);
        // Page info
        const pageInfo = figma.createText();
        pageInfo.fontName = { family: 'SF Pro Display', style: 'Regular' };
        pageInfo.fontSize = 14;
        pageInfo.characters = `📄 Page: ${pageName}`;
        pageInfo.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }];
        pageInfo.x = 30;
        pageInfo.y = 55;
        header.appendChild(pageInfo);
        // Content area
        const contentArea = figma.createFrame();
        contentArea.resize(760, 480);
        contentArea.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }];
        contentArea.cornerRadius = 12;
        contentArea.x = 20;
        contentArea.y = 100;
        detailFrame.appendChild(contentArea);
        // Component details
        const details = [
            { label: 'Component Type', value: 'Instance Component', icon: '🧩' },
            { label: 'Created Date', value: new Date().toLocaleDateString(), icon: '📅' },
            { label: 'Last Modified', value: new Date().toLocaleDateString(), icon: '✏️' },
            { label: 'Usage Count', value: '12 instances', icon: '📊' }
        ];
        let detailY = 30;
        for (const detail of details) {
            const detailRow = figma.createFrame();
            detailRow.resize(720, 40);
            detailRow.fills = [{ type: 'SOLID', color: { r: 0.98, g: 0.98, b: 0.99 } }];
            detailRow.cornerRadius = 6;
            detailRow.x = 20;
            detailRow.y = detailY;
            const icon = figma.createText();
            icon.fontName = { family: 'SF Pro Display', style: 'Regular' };
            icon.fontSize = 16;
            icon.characters = detail.icon;
            icon.x = 15;
            icon.y = 12;
            detailRow.appendChild(icon);
            const label = figma.createText();
            label.fontName = { family: 'SF Pro Display', style: 'Regular' };
            label.fontSize = 14;
            label.characters = detail.label;
            label.fills = [{ type: 'SOLID', color: { r: 0.4, g: 0.4, b: 0.4 } }];
            label.x = 50;
            label.y = 12;
            detailRow.appendChild(label);
            const value = figma.createText();
            value.fontName = { family: 'SF Pro Display', style: 'Regular' };
            value.fontSize = 14;
            value.characters = detail.value;
            value.fills = [{ type: 'SOLID', color: { r: 0.1, g: 0.1, b: 0.1 } }];
            value.x = 200;
            value.y = 12;
            detailRow.appendChild(value);
            contentArea.appendChild(detailRow);
            detailY += 50;
        }
        // Return to Audit button (positioned at bottom center)
        const returnButton = this.createReturnToAuditButton();
        returnButton.x = (detailFrame.width - returnButton.width) / 2;
        returnButton.y = detailFrame.height - 80;
        detailFrame.appendChild(returnButton);
        return detailFrame;
    }
    async handleComponentClick(componentName, pageName) {
        try {
            // Find the component by name and page
            const component = this.components.find(comp => comp.name === componentName && comp.pageName === pageName);
            if (component) {
                await this.navigateToComponent(component.id);
                figma.notify(`🔍 Navigated to ${componentName} on ${pageName}`, { timeout: 3000 });
            }
            else {
                figma.notify(`❌ Component ${componentName} not found on ${pageName}`, { error: true });
            }
        }
        catch (error) {
            console.error('Error handling component click:', error);
            figma.notify('Error navigating to component', { error: true });
        }
    }
    async returnToAudit() {
        try {
            // Find and remove the component detail view
            const detailViews = figma.currentPage.children.filter(child => child.name && child.name.startsWith('Component Detail:'));
            for (const detailView of detailViews) {
                detailView.remove();
            }
            // Find the main audit report
            const auditReport = figma.currentPage.children.find(child => child.name && child.name.includes('Design System Audit Report'));
            if (auditReport) {
                // Scroll back to the audit report
                figma.viewport.scrollAndZoomIntoView([auditReport]);
                figma.currentPage.selection = [auditReport];
                figma.notify('🔙 Returned to DS Audit Report', { timeout: 2000 });
            }
            else {
                figma.notify('Audit report not found', { error: true });
            }
        }
        catch (error) {
            console.error('Error returning to audit:', error);
            figma.notify('Error returning to audit', { error: true });
        }
    }
    createReturnToAuditButton() {
        const buttonFrame = figma.createFrame();
        buttonFrame.name = 'Return to DS Audit';
        buttonFrame.resize(200, 50);
        buttonFrame.fills = [{ type: 'SOLID', color: { r: 0.2, g: 0.6, b: 0.9 } }];
        buttonFrame.cornerRadius = 8;
        buttonFrame.effects = [{
                type: 'DROP_SHADOW',
                color: { r: 0, g: 0, b: 0, a: 0.1 },
                offset: { x: 0, y: 2 },
                radius: 4,
                spread: 0,
                visible: true,
                blendMode: 'NORMAL'
            }];
        // Button text
        const buttonText = figma.createText();
        buttonText.fontName = { family: 'SF Pro Display', style: 'Regular' };
        buttonText.fontSize = 14;
        buttonText.characters = '🔙 Return to DS Audit';
        buttonText.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }];
        buttonText.x = (buttonFrame.width - buttonText.width) / 2;
        buttonText.y = (buttonFrame.height - buttonText.height) / 2;
        buttonFrame.appendChild(buttonText);
        return buttonFrame;
    }
    async createIssuesSection(parent, startY, health) {
        // Section Title
        const sectionTitle = figma.createText();
        sectionTitle.fontName = { family: 'SF Pro Display', style: 'Regular' };
        sectionTitle.fontSize = 24;
        sectionTitle.characters = '🚨 Issues & Recommendations';
        sectionTitle.fills = [{ type: 'SOLID', color: { r: 0.1, g: 0.1, b: 0.1 } }];
        sectionTitle.x = 40;
        sectionTitle.y = startY;
        parent.appendChild(sectionTitle);
        let currentY = startY + 50;
        // If theme didn't match, show only informational hint here and stop
        if (health && health.themeMatched === false) {
            const info = figma.createText();
            info.fontName = { family: 'SF Pro Display', style: 'Regular' };
            info.fontSize = 16;
            info.characters = `ℹ️ No components found for theme ${health.selectedTheme}. Please select the correct theme for this file and run again.`;
            info.fills = [{ type: 'SOLID', color: { r: 0.4, g: 0.4, b: 0.4 } }];
            info.x = 40;
            info.y = currentY;
            parent.appendChild(info);
            return currentY + 40;
        }
        const tokenCompliance = health.tokenCompliance || { overall: 0, color: 0, spacing: 0, radius: 0, issues: [], recommendations: [] };
        // Issues with clickable navigation
        if (tokenCompliance.issues.length > 0) {
            const issuesTitle = figma.createText();
            issuesTitle.fontName = { family: 'SF Pro Display', style: 'Regular' };
            issuesTitle.fontSize = 18;
            issuesTitle.characters = '🚨 Critical Issues (Click to navigate)';
            issuesTitle.fills = [{ type: 'SOLID', color: { r: 0.8, g: 0.2, b: 0.2 } }];
            issuesTitle.x = 40;
            issuesTitle.y = currentY;
            parent.appendChild(issuesTitle);
            currentY += 40;
            for (const issue of tokenCompliance.issues.slice(0, 5)) {
                const issueFrame = figma.createFrame();
                issueFrame.name = `Issue: ${issue}`;
                issueFrame.resize(500, 35);
                issueFrame.fills = [{ type: 'SOLID', color: { r: 0.98, g: 0.95, b: 0.95 } }];
                issueFrame.cornerRadius = 8;
                issueFrame.effects = [{
                        type: 'DROP_SHADOW',
                        color: { r: 0, g: 0, b: 0, a: 0.05 },
                        offset: { x: 0, y: 1 },
                        radius: 3,
                        spread: 0,
                        visible: true,
                        blendMode: 'NORMAL'
                    }];
                issueFrame.x = 60;
                issueFrame.y = currentY;
                const issueText = figma.createText();
                issueText.fontName = { family: 'SF Pro Display', style: 'Regular' };
                issueText.fontSize = 14;
                issueText.characters = `• ${issue}`;
                issueText.fills = [{ type: 'SOLID', color: { r: 0.6, g: 0.6, b: 0.6 } }];
                issueText.x = 15;
                issueText.y = 10;
                issueFrame.appendChild(issueText);
                // Add clickable indicator with hover effect
                const clickIcon = figma.createText();
                clickIcon.fontName = { family: 'SF Pro Display', style: 'Regular' };
                clickIcon.fontSize = 14;
                clickIcon.characters = '🔍';
                clickIcon.fills = [{ type: 'SOLID', color: { r: 0.2, g: 0.6, b: 0.9 } }];
                clickIcon.x = 450;
                clickIcon.y = 10;
                issueFrame.appendChild(clickIcon);
                // Add "Click to navigate" text
                const clickText = figma.createText();
                clickText.fontName = { family: 'SF Pro Display', style: 'Regular' };
                clickText.fontSize = 10;
                clickText.characters = 'Click to navigate';
                clickText.fills = [{ type: 'SOLID', color: { r: 0.4, g: 0.4, b: 0.4 } }];
                clickText.x = 350;
                clickText.y = 20;
                issueFrame.appendChild(clickText);
                parent.appendChild(issueFrame);
                currentY += 40;
            }
            currentY += 20;
        }
        // Recommendations with action indicators
        if (tokenCompliance.recommendations.length > 0) {
            const recsTitle = figma.createText();
            recsTitle.fontName = { family: 'SF Pro Display', style: 'Regular' };
            recsTitle.fontSize = 18;
            recsTitle.characters = '💡 Actionable Recommendations';
            recsTitle.fills = [{ type: 'SOLID', color: { r: 0.2, g: 0.6, b: 0.2 } }];
            recsTitle.x = 40;
            recsTitle.y = currentY;
            parent.appendChild(recsTitle);
            currentY += 40;
            for (const rec of tokenCompliance.recommendations.slice(0, 5)) {
                const recFrame = figma.createFrame();
                recFrame.name = `Recommendation: ${rec}`;
                recFrame.resize(500, 35);
                recFrame.fills = [{ type: 'SOLID', color: { r: 0.95, g: 0.98, b: 0.95 } }];
                recFrame.cornerRadius = 8;
                recFrame.effects = [{
                        type: 'DROP_SHADOW',
                        color: { r: 0, g: 0, b: 0, a: 0.05 },
                        offset: { x: 0, y: 1 },
                        radius: 3,
                        spread: 0,
                        visible: true,
                        blendMode: 'NORMAL'
                    }];
                recFrame.x = 60;
                recFrame.y = currentY;
                const recText = figma.createText();
                recText.fontName = { family: 'SF Pro Display', style: 'Regular' };
                recText.fontSize = 14;
                recText.characters = `• ${rec}`;
                recText.fills = [{ type: 'SOLID', color: { r: 0.6, g: 0.6, b: 0.6 } }];
                recText.x = 15;
                recText.y = 10;
                recFrame.appendChild(recText);
                // Add action indicator
                const actionIcon = figma.createText();
                actionIcon.fontName = { family: 'SF Pro Display', style: 'Regular' };
                actionIcon.fontSize = 14;
                actionIcon.characters = '⚡';
                actionIcon.fills = [{ type: 'SOLID', color: { r: 0.2, g: 0.8, b: 0.2 } }];
                actionIcon.x = 450;
                actionIcon.y = 10;
                recFrame.appendChild(actionIcon);
                // Add "Click for details" text
                const actionText = figma.createText();
                actionText.fontName = { family: 'SF Pro Display', style: 'Regular' };
                actionText.fontSize = 10;
                actionText.characters = 'Click for details';
                actionText.fills = [{ type: 'SOLID', color: { r: 0.4, g: 0.4, b: 0.4 } }];
                actionText.x = 350;
                actionText.y = 20;
                recFrame.appendChild(actionText);
                parent.appendChild(recFrame);
                currentY += 40;
            }
        }
        return currentY + 40;
    }
    generateSummaryText(health) {
        const date = new Date().toLocaleDateString();
        const time = new Date().toLocaleTimeString();
        return `Design System Analytics Summary
Generated: ${date} at ${time}

📊 OVERVIEW
Total Components: ${health.totalComponents}
Health Score: ${health.healthScore}%

⚠️ MISSING INFORMATION
• Missing Styles: ${health.missingStyles}
• Missing Variables: ${health.missingVariables}
• Missing Descriptions: ${health.missingDescriptions}
• Missing Prototype Links: ${health.missingPrototypeLinks}

🔍 RECOMMENDATIONS
${health.namingInconsistencies.length > 0 ? `• Fix naming inconsistencies: ${health.namingInconsistencies.join(', ')}\n` : ''}
${health.unusedComponents.length > 0 ? `• Review unused components: ${health.unusedComponents.length} found\n` : ''}

💡 NEXT STEPS
1. Add missing styles and variables to components
2. Write descriptions for undocumented components
3. Create prototype links for interactive components
4. Standardize naming conventions
5. Review and remove obsolete components`;
    }
    exportToCSV() {
        const headers = ['Name', 'Page', 'Has Variables', 'Has Styles', 'Has Description', 'Has Prototype Links', 'Naming Pattern'];
        const rows = this.components.map(c => [
            c.name,
            c.pageName,
            c.hasVariables ? 'Yes' : 'No',
            c.hasStyles ? 'Yes' : 'No',
            c.hasDescription ? 'Yes' : 'No',
            c.hasPrototypeLinks ? 'Yes' : 'No',
            c.namingPattern
        ]);
        return [headers, ...rows].map(row => row.join(',')).join('\n');
    }
    exportToJSON() {
        return JSON.stringify({
            generatedAt: new Date().toISOString(),
            components: this.components,
            health: this.calculateHealthMetrics()
        }, null, 2);
    }
}
// Plugin initialization
const analyzer = new DesignSystemAnalyzer();
// Test basic functionality
console.log('DS Analytics Plugin initialized');
console.log('Figma API available:', !!figma);
console.log('Current page:', ((_a = figma.currentPage) === null || _a === void 0 ? void 0 : _a.name) || 'No page');
// Show UI
figma.showUI(__html__, { width: 400, height: 600 });
// Load pages and send to UI
const pages = analyzer.getPages();
figma.ui.postMessage({ type: 'pages-loaded', pages: pages });
// Auto-refresh logic removed - was causing performance issues
// Selection change auto-check removed - was causing performance issues
// Message handling
figma.ui.onmessage = async (msg) => {
    try {
        switch (msg.type) {
            case 'analyze-library':
                const selectedPage = msg.selectedPage || 'all';
                console.log('🔍 Starting analysis for page:', selectedPage);
                // Set up timeout to close plugin if analysis takes too long
                const timeoutId = setTimeout(() => {
                    const sarcasticMessages = [
                        "⏰ This is taking longer than a Netflix series... Closing plugin!",
                        "🐌 Analysis slower than dial-up internet. Time to go!",
                        "⏳ Even my patience has limits. Plugin closing!",
                        "🚀 This analysis is taking longer than a SpaceX launch. Bye!",
                        "⏰ Time's up! This is taking longer than a government meeting.",
                        "🐢 Slower than a tortoise race. Plugin shutting down!",
                        "⏳ Analysis taking longer than a Windows update. Closing!",
                        "🚪 This is taking forever. Time to close the door on this plugin!",
                        "⏰ Even my AI patience has limits. Plugin closing!",
                        "🐌 Slower than a snail on vacation. Bye bye!"
                    ];
                    const randomMessage = sarcasticMessages[Math.floor(Math.random() * sarcasticMessages.length)];
                    figma.notify(randomMessage, { timeout: 3000 });
                    figma.closePlugin();
                }, 4 * 60 * 1000); // 4 minutes timeout
                try {
                    const health = await analyzer.analyzeLibrary(selectedPage);
                    clearTimeout(timeoutId); // Clear timeout if analysis completes
                    console.log('📊 Analysis complete, sending data to UI:', health);
                    figma.ui.postMessage({ type: 'analysis-complete', data: health });
                }
                catch (error) {
                    clearTimeout(timeoutId); // Clear timeout on error
                    console.error('Analysis failed:', error);
                    figma.ui.postMessage({
                        type: 'error',
                        message: 'Analysis failed: ' + (error instanceof Error ? error.message : 'Unknown error')
                    });
                }
                break;
            case 'get-components-by-page':
                const componentsByPage = analyzer.getComponentsByPage();
                figma.ui.postMessage({ type: 'components-by-page', data: componentsByPage });
                break;
            case 'get-missing-info':
                const missingInfo = analyzer.getComponentsMissingInfo();
                figma.ui.postMessage({ type: 'missing-info', data: missingInfo });
                break;
            case 'get-analytics':
                const analytics = await analyzer.getComponentUsageAnalytics();
                figma.ui.postMessage({ type: 'analytics', data: analytics });
                break;
            case 'generate-summary':
                await analyzer.generateSummaryFrame();
                figma.ui.postMessage({ type: 'summary-generated' });
                break;
            case 'generate-visual-report':
                await analyzer.generateSummaryFrame();
                figma.ui.postMessage({ type: 'visual-report-generated' });
                figma.notify('📊 Visual audit report created in Figma!', { timeout: 3000 });
                break;
            case 'export-csv':
                const csv = analyzer.exportToCSV();
                figma.ui.postMessage({ type: 'csv-export', data: csv });
                break;
            case 'navigate-to-component':
                if (typeof msg.componentId === 'string') {
                    await analyzer.navigateToComponent(msg.componentId);
                }
                break;
            case 'get-components-with-issues':
                const componentsWithIssues = analyzer.getComponentsWithIssues();
                figma.ui.postMessage({
                    type: 'components-with-issues',
                    components: componentsWithIssues
                });
                break;
            case 'export-json':
                const json = analyzer.exportToJSON();
                figma.ui.postMessage({ type: 'json-export', data: json });
                break;
            case 'handle-component-click':
                try {
                    const { componentName, pageName } = msg;
                    await analyzer.handleComponentClick(componentName, pageName);
                }
                catch (error) {
                    console.error('Error handling component click:', error);
                    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
                    figma.ui.postMessage({ type: 'error', message: errorMessage });
                }
                break;
            case 'check-selected-component':
                // Manual check only - no auto-checking
                await analyzer.checkSelectedComponent();
                break;
            case 'refresh-analysis':
                const selectedPageRefresh = msg.selectedPage || 'all';
                const refreshedHealth = await analyzer.analyzeLibrary(selectedPageRefresh);
                const refreshedIssues = analyzer.getIssuesByPage();
                figma.ui.postMessage({
                    type: 'analysis-refreshed',
                    health: refreshedHealth,
                    issues: refreshedIssues
                });
                break;
            case 'return-to-audit':
                try {
                    await analyzer.returnToAudit();
                }
                catch (error) {
                    console.error('Error returning to audit:', error);
                    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
                    figma.ui.postMessage({ type: 'error', message: errorMessage });
                }
                break;
            case 'cancel':
                figma.closePlugin();
                break;
        }
    }
    catch (error) {
        console.error('Plugin error:', error);
        const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
        figma.ui.postMessage({ type: 'error', message: errorMessage });
    }
};
