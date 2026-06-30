# Reusable Components

## ConfirmDialogComponent

A reusable confirmation dialog component built on top of PrimeReact's ConfirmDialog.

### Basic Usage

1. Include the `ConfirmDialogComponent` once in your page or layout:

```tsx
import ConfirmDialogComponent from '@/layout/components/ConfirmDialogComponent';

// In your component's render method
return (
    <div>
        <ConfirmDialogComponent />
        {/* Rest of your component */}
    </div>
);
```

2. Use the utility functions to show different types of confirmation dialogs:

```tsx
import { showConfirmDialog, showDeleteConfirmation, showToggleStatusConfirmation } from '@/layout/components/ConfirmDialogComponent';

// Basic confirmation dialog
showConfirmDialog({
    message: 'Are you sure you want to proceed?',
    header: 'Confirmation',
    accept: () => {
        // Do something on accept
    }
});

// Delete confirmation dialog
showDeleteConfirmation('Item name', () => {
    // Do something when deletion is confirmed
});

// Toggle status confirmation dialog
showToggleStatusConfirmation(
    true, // isActive
    'Item name',
    () => {
        // Do something when status toggle is confirmed
    }
);
```

### API

#### `showConfirmDialog(options: ConfirmDialogOptions)`

Shows a customizable confirmation dialog.

**ConfirmDialogOptions:**

| Property        | Type       | Description                            | Default                             |
| --------------- | ---------- | -------------------------------------- | ----------------------------------- |
| message         | string     | Text message to display                | (Required)                          |
| header          | string     | Dialog header                          | (Required)                          |
| acceptLabel     | string     | Accept button label                    | "Đồng ý"                            |
| rejectLabel     | string     | Reject button label                    | "Quay lại"                          |
| icon            | string     | Icon to display                        | "pi pi-exclamation-triangle"        |
| acceptClassName | string     | CSS class for accept button            | "p-button-danger p-button-outlined" |
| rejectClassName | string     | CSS class for reject button            | "p-button-outlined"                 |
| accept          | () => void | Function to call on accept             | () => {}                            |
| reject          | () => void | Function to call on reject             | () => {}                            |
| acceptIcon      | string     | Icon for accept button                 | undefined                           |
| rejectIcon      | string     | Icon for reject button                 | undefined                           |
| className       | string     | CSS class for dialog                   | undefined                           |
| position        | string     | Dialog position                        | undefined                           |
| rtl             | boolean    | Right-to-left mode                     | undefined                           |
| closable        | boolean    | Whether dialog is closable             | undefined                           |
| dismissableMask | boolean    | Whether clicking mask dismisses dialog | undefined                           |

#### `showDeleteConfirmation(itemName: string, onConfirm: () => void, additionalOptions?: Partial<ConfirmDialogOptions>)`

Shows a confirmation dialog for deletion.

**Parameters:**

| Parameter         | Type                          | Description                                 |
| ----------------- | ----------------------------- | ------------------------------------------- |
| itemName          | string                        | Name of the item to delete                  |
| onConfirm         | () => void                    | Function to call when deletion is confirmed |
| additionalOptions | Partial<ConfirmDialogOptions> | Optional additional configuration options   |

#### `showToggleStatusConfirmation(isActive: boolean, itemName: string, onConfirm: () => void, additionalOptions?: Partial<ConfirmDialogOptions>)`

Shows a confirmation dialog for toggling item status.

**Parameters:**

| Parameter         | Type                          | Description                                      |
| ----------------- | ----------------------------- | ------------------------------------------------ |
| isActive          | boolean                       | Current status of the item                       |
| itemName          | string                        | Name of the item                                 |
| onConfirm         | () => void                    | Function to call when status change is confirmed |
| additionalOptions | Partial<ConfirmDialogOptions> | Optional additional configuration options        |
