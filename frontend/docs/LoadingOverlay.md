# LoadingOverlay Component

The `LoadingOverlay` component is a reusable loading indicator that can be used throughout the application to provide a consistent loading experience.

## Basic Usage

```tsx
import LoadingOverlay from '@/layout/components/LoadingOverlay';

// In your component
const [isLoading, setIsLoading] = useState(false);

// In your JSX
return (
  <div style={{ position: 'relative' }}>
    <LoadingOverlay visible={isLoading} />
    {/* Your component content */}
  </div>
);
```

## Props

The `LoadingOverlay` component accepts the following props:

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `visible` | boolean | - | Whether the overlay is visible |
| `message` | string | 'Đang tải dữ liệu...' | The main message to display |
| `subMessage` | string | undefined | An optional secondary message to display |
| `zIndex` | number | 9999 | The z-index of the overlay |
| `position` | 'fixed' \| 'absolute' | 'absolute' | The CSS position of the overlay |
| `spinnerSize` | string | '50px' | The size of the spinner |
| `backgroundColor` | string | 'rgba(0, 0, 0, 0.6)' | The background color of the overlay |

## Examples

### Basic Loading Overlay

```tsx
<LoadingOverlay visible={isLoading} />
```

### Custom Message

```tsx
<LoadingOverlay 
  visible={isLoading} 
  message="Đang xử lý..." 
/>
```

### With Secondary Message

```tsx
<LoadingOverlay 
  visible={isLoading} 
  message="Đang tải dữ liệu..." 
  subMessage="Vui lòng đợi trong giây lát" 
/>
```

### Fixed Position (covers entire viewport)

```tsx
<LoadingOverlay 
  visible={isLoading} 
  position="fixed" 
/>
```

### Custom Styling

```tsx
<LoadingOverlay 
  visible={isLoading} 
  spinnerSize="70px"
  backgroundColor="rgba(0, 0, 0, 0.8)"
  zIndex={1000}
/>
```

## Best Practices

1. Always place the `LoadingOverlay` component inside a container with `position: relative` when using `position="absolute"`.
2. Use `position="fixed"` for full-page loading overlays.
3. Use `position="absolute"` for loading overlays that should only cover a specific component.
4. Provide clear and concise messages to inform users about what's happening.
