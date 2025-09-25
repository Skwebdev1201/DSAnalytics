import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
// Design System Analytics Plugin UI
// React components for the plugin interface
const { useState, useEffect } = React;
// Main App Component
function App() {
    const [activeTab, setActiveTab] = useState('overview');
    const [isLoading, setIsLoading] = useState(false);
    const [libraryHealth, setLibraryHealth] = useState(null);
    const [componentsByPage, setComponentsByPage] = useState({});
    const [missingInfo, setMissingInfo] = useState([]);
    const [analytics, setAnalytics] = useState({});
    const [error, setError] = useState('');
    useEffect(() => {
        // Listen for messages from the plugin
        window.onmessage = (event) => {
            const message = event.data.pluginMessage;
            if (!message)
                return;
            switch (message.type) {
                case 'analysis-complete':
                    setLibraryHealth(message.data);
                    setIsLoading(false);
                    break;
                case 'components-by-page':
                    setComponentsByPage(message.data);
                    break;
                case 'missing-info':
                    setMissingInfo(message.data);
                    break;
                case 'analytics':
                    setAnalytics(message.data);
                    break;
                case 'summary-generated':
                    setIsLoading(false);
                    break;
                case 'csv-export':
                    downloadFile(message.data, 'ds-analytics.csv', 'text/csv');
                    break;
                case 'json-export':
                    downloadFile(message.data, 'ds-analytics.json', 'application/json');
                    break;
                case 'error':
                    setError(message.message);
                    setIsLoading(false);
                    break;
            }
        };
    }, []);
    const downloadFile = (content, filename, contentType) => {
        const blob = new Blob([content], { type: contentType });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
    };
    const handleAnalyze = () => {
        setIsLoading(true);
        setError('');
        parent.postMessage({ pluginMessage: { type: 'analyze-library' } }, '*');
    };
    const handleGetComponents = () => {
        parent.postMessage({ pluginMessage: { type: 'get-components-by-page' } }, '*');
    };
    const handleGetMissingInfo = () => {
        parent.postMessage({ pluginMessage: { type: 'get-missing-info' } }, '*');
    };
    const handleGetAnalytics = () => {
        parent.postMessage({ pluginMessage: { type: 'get-analytics' } }, '*');
    };
    const handleGenerateSummary = () => {
        setIsLoading(true);
        parent.postMessage({ pluginMessage: { type: 'generate-summary' } }, '*');
    };
    const handleExportCSV = () => {
        parent.postMessage({ pluginMessage: { type: 'export-csv' } }, '*');
    };
    const handleExportJSON = () => {
        parent.postMessage({ pluginMessage: { type: 'export-json' } }, '*');
    };
    const handleCancel = () => {
        parent.postMessage({ pluginMessage: { type: 'cancel' } }, '*');
    };
    return (_jsxs("div", { className: "h-screen bg-figma-dark text-white flex flex-col", children: [_jsxs("div", { className: "bg-figma-darker p-4 border-b border-gray-700", children: [_jsx("h1", { className: "text-xl font-semibold text-figma-blue", children: "Design System Analytics" }), _jsx("p", { className: "text-sm text-gray-400 mt-1", children: "Analyze and maintain your design system" })] }), _jsx("div", { className: "bg-figma-darker border-b border-gray-700", children: _jsx("nav", { className: "flex space-x-1 p-2", children: [
                        { id: 'overview', label: 'Overview', icon: '📊' },
                        { id: 'missing-info', label: 'Missing Info', icon: '⚠️' },
                        { id: 'usage-analytics', label: 'Usage Analytics', icon: '📈' },
                        { id: 'summary', label: 'Summary', icon: '📋' }
                    ].map(tab => (_jsxs("button", { onClick: () => setActiveTab(tab.id), className: `px-4 py-2 rounded-lg text-sm font-medium transition-colors ${activeTab === tab.id
                            ? 'bg-figma-blue text-white'
                            : 'text-gray-400 hover:text-white hover:bg-gray-700'}`, children: [_jsx("span", { className: "mr-2", children: tab.icon }), tab.label] }, tab.id))) }) }), _jsxs("div", { className: "flex-1 overflow-auto p-6", children: [error && (_jsx("div", { className: "mb-4 p-4 bg-red-900 border border-red-700 rounded-lg", children: _jsx("p", { className: "text-red-200", children: error }) })), activeTab === 'overview' && (_jsx(OverviewTab, { libraryHealth: libraryHealth, componentsByPage: componentsByPage, onAnalyze: handleAnalyze, onGetComponents: handleGetComponents, isLoading: isLoading })), activeTab === 'missing-info' && (_jsx(MissingInfoTab, { missingInfo: missingInfo, onGetMissingInfo: handleGetMissingInfo })), activeTab === 'usage-analytics' && (_jsx(UsageAnalyticsTab, { analytics: analytics, onGetAnalytics: handleGetAnalytics })), activeTab === 'summary' && (_jsx(SummaryTab, { libraryHealth: libraryHealth, onGenerateSummary: handleGenerateSummary, onExportCSV: handleExportCSV, onExportJSON: handleExportJSON, isLoading: isLoading }))] }), _jsxs("div", { className: "bg-figma-darker p-4 border-t border-gray-700 flex justify-between items-center", children: [_jsx("div", { className: "text-sm text-gray-400", children: libraryHealth && `Health Score: ${libraryHealth.healthScore}%` }), _jsx("button", { onClick: handleCancel, className: "px-4 py-2 bg-gray-600 hover:bg-gray-700 rounded-lg text-sm font-medium transition-colors", children: "Close" })] })] }));
}
// Overview Tab Component
function OverviewTab({ libraryHealth, componentsByPage, onAnalyze, onGetComponents, isLoading }) {
    return (_jsxs("div", { className: "space-y-6", children: [_jsxs("div", { className: "flex justify-between items-center", children: [_jsx("h2", { className: "text-2xl font-bold", children: "Library Overview" }), _jsx("button", { onClick: onAnalyze, disabled: isLoading, className: "px-6 py-2 bg-figma-blue hover:bg-blue-600 disabled:opacity-50 rounded-lg font-medium transition-colors", children: isLoading ? 'Analyzing...' : 'Analyze Library' })] }), libraryHealth && (_jsxs("div", { className: "grid grid-cols-2 md:grid-cols-4 gap-4", children: [_jsx(MetricCard, { title: "Total Components", value: libraryHealth.totalComponents, color: "blue" }), _jsx(MetricCard, { title: "Missing Styles", value: libraryHealth.missingStyles, color: "yellow" }), _jsx(MetricCard, { title: "Missing Variables", value: libraryHealth.missingVariables, color: "red" }), _jsx(MetricCard, { title: "Health Score", value: `${libraryHealth.healthScore}%`, color: "green" })] })), _jsxs("div", { className: "bg-figma-darker rounded-lg p-4", children: [_jsxs("div", { className: "flex justify-between items-center mb-4", children: [_jsx("h3", { className: "text-lg font-semibold", children: "Components by Page" }), _jsx("button", { onClick: onGetComponents, className: "px-4 py-2 bg-gray-600 hover:bg-gray-700 rounded-lg text-sm transition-colors", children: "Refresh" })] }), Object.keys(componentsByPage).length > 0 ? (_jsx("div", { className: "space-y-3", children: Object.entries(componentsByPage).map(([pageName, components]) => (_jsxs("div", { className: "flex justify-between items-center p-3 bg-gray-800 rounded-lg", children: [_jsx("span", { className: "font-medium", children: pageName }), _jsxs("span", { className: "text-figma-blue font-semibold", children: [components.length, " components"] })] }, pageName))) })) : (_jsx("p", { className: "text-gray-400 text-center py-8", children: "Click \"Analyze Library\" to see components by page" }))] })] }));
}
// Missing Info Tab Component
function MissingInfoTab({ missingInfo, onGetMissingInfo }) {
    return (_jsxs("div", { className: "space-y-6", children: [_jsxs("div", { className: "flex justify-between items-center", children: [_jsx("h2", { className: "text-2xl font-bold", children: "Missing Information" }), _jsx("button", { onClick: onGetMissingInfo, className: "px-4 py-2 bg-figma-blue hover:bg-blue-600 rounded-lg font-medium transition-colors", children: "Refresh" })] }), missingInfo.length > 0 ? (_jsx("div", { className: "space-y-4", children: missingInfo.map(component => (_jsxs("div", { className: "bg-figma-darker rounded-lg p-4", children: [_jsxs("div", { className: "flex justify-between items-start mb-2", children: [_jsx("h3", { className: "font-semibold text-figma-blue", children: component.name }), _jsx("span", { className: "text-sm text-gray-400", children: component.pageName })] }), _jsxs("div", { className: "grid grid-cols-2 md:grid-cols-4 gap-2 text-sm", children: [_jsx(MissingIndicator, { label: "Variables", has: component.hasVariables }), _jsx(MissingIndicator, { label: "Styles", has: component.hasStyles }), _jsx(MissingIndicator, { label: "Description", has: component.hasDescription }), _jsx(MissingIndicator, { label: "Prototype Links", has: component.hasPrototypeLinks })] })] }, component.id))) })) : (_jsxs("div", { className: "text-center py-12", children: [_jsx("p", { className: "text-gray-400 text-lg", children: "No components with missing information found!" }), _jsx("p", { className: "text-gray-500 mt-2", children: "Your design system is well-maintained." })] }))] }));
}
// Usage Analytics Tab Component
function UsageAnalyticsTab({ analytics, onGetAnalytics }) {
    return (_jsxs("div", { className: "space-y-6", children: [_jsxs("div", { className: "flex justify-between items-center", children: [_jsx("h2", { className: "text-2xl font-bold", children: "Usage Analytics" }), _jsx("button", { onClick: onGetAnalytics, className: "px-4 py-2 bg-figma-blue hover:bg-blue-600 rounded-lg font-medium transition-colors", children: "Get Analytics" })] }), _jsxs("div", { className: "bg-figma-darker rounded-lg p-4", children: [_jsx("h3", { className: "text-lg font-semibold mb-4", children: "Component Usage" }), Object.keys(analytics.componentUsage || {}).length > 0 ? (_jsx("div", { className: "space-y-3", children: Object.entries(analytics.componentUsage).slice(0, 10).map(([componentId, usage]) => (_jsxs("div", { className: "flex justify-between items-center p-3 bg-gray-800 rounded-lg", children: [_jsx("span", { className: "text-sm text-gray-300", children: componentId }), _jsxs("span", { className: "text-figma-green font-semibold", children: [usage, " uses"] })] }, componentId))) })) : (_jsx("p", { className: "text-gray-400 text-center py-8", children: "Click \"Get Analytics\" to fetch component usage data" }))] }), _jsxs("div", { className: "bg-figma-darker rounded-lg p-4", children: [_jsx("h3", { className: "text-lg font-semibold mb-4", children: "Usage Trends" }), _jsx("p", { className: "text-gray-400 text-center py-8", children: "Usage trend analysis will be available when Figma's analytics API is integrated" })] })] }));
}
// Summary Tab Component
function SummaryTab({ libraryHealth, onGenerateSummary, onExportCSV, onExportJSON, isLoading }) {
    return (_jsxs("div", { className: "space-y-6", children: [_jsxs("div", { className: "flex justify-between items-center", children: [_jsx("h2", { className: "text-2xl font-bold", children: "Summary & Export" }), _jsx("button", { onClick: onGenerateSummary, disabled: isLoading, className: "px-6 py-2 bg-figma-green hover:bg-green-600 disabled:opacity-50 rounded-lg font-medium transition-colors", children: isLoading ? 'Generating...' : 'Generate Summary Frame' })] }), libraryHealth && (_jsxs("div", { className: "bg-figma-darker rounded-lg p-6", children: [_jsx("h3", { className: "text-xl font-semibold mb-4", children: "Library Health Summary" }), _jsxs("div", { className: "space-y-4", children: [_jsxs("div", { className: "flex justify-between items-center", children: [_jsx("span", { children: "Total Components:" }), _jsx("span", { className: "font-semibold text-figma-blue", children: libraryHealth.totalComponents })] }), _jsxs("div", { className: "flex justify-between items-center", children: [_jsx("span", { children: "Health Score:" }), _jsxs("span", { className: `font-semibold ${libraryHealth.healthScore >= 80 ? 'text-figma-green' :
                                            libraryHealth.healthScore >= 60 ? 'text-figma-yellow' : 'text-figma-red'}`, children: [libraryHealth.healthScore, "%"] })] }), _jsxs("div", { className: "flex justify-between items-center", children: [_jsx("span", { children: "Missing Styles:" }), _jsx("span", { className: "font-semibold text-figma-yellow", children: libraryHealth.missingStyles })] }), _jsxs("div", { className: "flex justify-between items-center", children: [_jsx("span", { children: "Missing Variables:" }), _jsx("span", { className: "font-semibold text-figma-red", children: libraryHealth.missingVariables })] }), _jsxs("div", { className: "flex justify-between items-center", children: [_jsx("span", { children: "Missing Descriptions:" }), _jsx("span", { className: "font-semibold text-figma-yellow", children: libraryHealth.missingDescriptions })] }), _jsxs("div", { className: "flex justify-between items-center", children: [_jsx("span", { children: "Missing Prototype Links:" }), _jsx("span", { className: "font-semibold text-figma-yellow", children: libraryHealth.missingPrototypeLinks })] })] })] })), _jsxs("div", { className: "bg-figma-darker rounded-lg p-6", children: [_jsx("h3", { className: "text-lg font-semibold mb-4", children: "Export Options" }), _jsxs("div", { className: "flex space-x-4", children: [_jsx("button", { onClick: onExportCSV, className: "px-6 py-3 bg-gray-600 hover:bg-gray-700 rounded-lg font-medium transition-colors", children: "Export CSV" }), _jsx("button", { onClick: onExportJSON, className: "px-6 py-3 bg-gray-600 hover:bg-gray-700 rounded-lg font-medium transition-colors", children: "Export JSON" })] }), _jsx("p", { className: "text-sm text-gray-400 mt-3", children: "Export your design system analytics for further analysis or reporting" })] })] }));
}
// Utility Components
function MetricCard({ title, value, color }) {
    const colorClasses = {
        blue: 'bg-blue-900 border-blue-700 text-blue-200',
        green: 'bg-green-900 border-green-700 text-green-200',
        yellow: 'bg-yellow-900 border-yellow-700 text-yellow-200',
        red: 'bg-red-900 border-red-700 text-red-200'
    };
    return (_jsxs("div", { className: `p-4 rounded-lg border ${colorClasses[color]}`, children: [_jsx("h3", { className: "text-sm font-medium opacity-80", children: title }), _jsx("p", { className: "text-2xl font-bold mt-1", children: value })] }));
}
function MissingIndicator({ label, has }) {
    return (_jsxs("div", { className: "flex items-center space-x-2", children: [_jsx("span", { className: `w-2 h-2 rounded-full ${has ? 'bg-figma-green' : 'bg-figma-red'}` }), _jsx("span", { className: has ? 'text-gray-400' : 'text-figma-red', children: label })] }));
}
// Render the app
ReactDOM.render(_jsx(App, {}), document.getElementById('root'));
