# Webpack Bundle Analyzer

The Webpack Bundle Analyzer is a tool that provides an interactive treemap visualization of your webpack bundle contents. It helps you understand what's inside your bundle, identify large dependencies, and optimize your application's performance.

## Overview

This tool has been integrated into the Next.js build process to help analyze bundle sizes and identify optimization opportunities. It provides:

- **Interactive treemap visualization** of bundle contents
- **Size analysis** (Stat, Parsed, Gzip sizes)
- **Module dependency tracking**
- **Chunk analysis** for code splitting
- **Performance insights** for optimization

## Setup

The bundle analyzer is already configured in the project with the following setup:

### Configuration Files

#### `next.config.js`

```javascript
webpack: (config, { isServer, dev }) => {
    // Add webpack-bundle-analyzer in production builds
    if (!isServer && !dev && process.env.ANALYZE === 'true') {
        const { BundleAnalyzerPlugin } = require('webpack-bundle-analyzer')
        config.plugins.push(
            new BundleAnalyzerPlugin({
                analyzerMode: 'server',
                analyzerPort: 8888,
                openAnalyzer: true,
                generateStatsFile: true,
                statsFilename: 'bundle-stats.json',
                defaultSizes: 'gzip',
                logLevel: 'info'
            })
        )
    }
    return config
}
```

#### `package.json` Script

```json
{
    "scripts": {
        "analyze": "cross-env ANALYZE=true npm run build"
    }
}
```

## Usage

### Running Bundle Analysis

```bash
# Navigate to frontend directory
cd frontend

# Run bundle analysis
npm run analyze
```

This command will:

1. Build your Next.js application in production mode
2. Generate bundle analysis
3. Open a browser window at `http://127.0.0.1:8888`
4. Create a `bundle-stats.json` file in `.next/` directory

### Accessing the Analysis

After running the analyze command, open your browser and navigate to:

```
http://127.0.0.1:8888
```

## Analysis Features

### Interactive Treemap

The analyzer provides an interactive treemap showing:

- **Bundle chunks** and their sizes
- **Module dependencies** and relationships
- **Size breakdown** by file type
- **Third-party libraries** and their impact

### Size Metrics

The analyzer displays three different size metrics:

| Metric | Description |
|--------|-------------|
| **Stat** | Original file sizes before any transformations |
| **Parsed** | Minified/processed sizes (default for analysis) |
| **Gzip** | Compressed sizes (most relevant for performance) |

### Navigation Features

- **Zoom in/out** on specific modules
- **Click on modules** to see their dependencies
- **Filter chunks** using the sidebar
- **Search** for specific modules
- **Hide/show chunks** using context menu

## Current Bundle Analysis

Based on the latest analysis, here are the key insights:

### Largest Pages (First Load JS)

- `/role-permissions`: 323 kB
- `/appointment/manual_input`: 338 kB
- `/system-config`: 283 kB

### Shared Chunks

- `1684-b04c7dc0adbbbee1.js`: 46.4 kB
- `4bd1b696-86738929ff156197.js`: 53.2 kB
- Other shared chunks: 2.11 kB

### Total Routes

- **39 pages** generated
- **Middleware**: 33.2 kB

## Optimization Opportunities

### Identified Areas for Improvement

1. **Large First Load JS**: Some pages have 300+ kB initial load
2. **Code Splitting**: Opportunities for lazy loading
3. **Shared Dependencies**: Optimization of common chunks

### Recommended Actions

#### 1. Code Splitting

```javascript
// Instead of importing entire libraries
import { Button, TextField, Dialog } from '@mui/material';

// Use dynamic imports
const Button = dynamic(() => import('@mui/material/Button'));
const TextField = dynamic(() => import('@mui/material/TextField'));
```

#### 2. Lazy Loading Components

```javascript
// Lazy load heavy components
const HeavyComponent = dynamic(() => import('./HeavyComponent'), {
    loading: () => <LoadingOverlay visible={true} />
});
```

#### 3. Tree Shaking

```javascript
// Import only what you need
import { Button } from '@mui/material/Button';
// Instead of
import { Button } from '@mui/material';
```

## Configuration Options

### BundleAnalyzerPlugin Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `analyzerMode` | 'server' \| 'static' \| 'json' \| 'disabled' | 'server' | How to display the analysis |
| `analyzerPort` | number | 8888 | Port for the analyzer server |
| `openAnalyzer` | boolean | true | Automatically open browser |
| `generateStatsFile` | boolean | true | Generate stats JSON file |
| `statsFilename` | string | 'bundle-stats.json' | Name of stats file |
| `defaultSizes` | 'stat' \| 'parsed' \| 'gzip' | 'gzip' | Default size metric |
| `logLevel` | 'info' \| 'warn' \| 'error' \| 'silent' | 'info' | Logging level |

### Environment Variables

| Variable | Description |
|----------|-------------|
| `ANALYZE=true` | Enables bundle analysis during build |

## Troubleshooting

### Common Issues

#### 1. Port Already in Use

If port 8888 is already in use, the analyzer will automatically find an available port.

#### 2. Build Failures

If the build fails due to TypeScript errors, fix the errors first before running analysis.

#### 3. Browser Not Opening

If the browser doesn't open automatically, manually navigate to `http://127.0.0.1:8888`.

### Performance Tips

1. **Run analysis in production mode** for accurate results
2. **Close other applications** to free up memory during analysis
3. **Use the interactive features** to drill down into specific modules
4. **Compare builds** over time to track bundle growth

## Best Practices

### Regular Analysis

- Run bundle analysis **before major releases**
- **Monitor bundle growth** over time
- **Set performance budgets** for bundle sizes

### Optimization Strategy

1. **Identify large dependencies** first
2. **Implement code splitting** for heavy components
3. **Use tree shaking** to remove unused code
4. **Optimize images and assets** separately
5. **Consider lazy loading** for non-critical features

### Documentation

- **Document optimization decisions** in code comments
- **Track bundle size changes** in version control
- **Share analysis results** with the team

## Related Tools

- **Next.js Bundle Analyzer**: Built-in Next.js bundle analysis
- **Lighthouse**: Performance auditing
- **Webpack Bundle Analyzer CLI**: Command-line analysis
- **Statoscope**: Advanced webpack analysis tool

## References

- [Webpack Bundle Analyzer Documentation](https://www.npmjs.com/package/webpack-bundle-analyzer)
- [Next.js Performance Optimization](https://nextjs.org/docs/advanced-features/analyzing-bundles)
- [Webpack Performance Guide](https://webpack.js.org/guides/build-performance/)
