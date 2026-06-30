import { useState, useEffect } from "react";

// Define enum for action types
export enum ActionType {
    EDITED = 'edited',
    DELETED = 'deleted'
}

// Define interface for recently changed items
export interface ChangedItem {
    id: string;
    actionType: ActionType;
    timestamp: number;
}

export const useRowHighlightEffects = (highlightDuration = 3000) => {
    // State for tracking changed items (only edited and deleted)
    const [changedItems, setChangedItems] = useState<ChangedItem[]>([]);

    // Store IDs of items being deleted to show visual feedback before they disappear
    const [deletingItems, setDeletingItems] = useState<string[]>([]);

    // Effect to clean up old changed items after highlight duration
    useEffect(() => {
        if (changedItems.length > 0) {
            const timer = setTimeout(() => {
                const now = Date.now();
                setChangedItems(prev =>
                    prev.filter(item => now - item.timestamp < highlightDuration)
                );
            }, highlightDuration);

            return () => clearTimeout(timer);
        }
    }, [changedItems, highlightDuration]);

    // Function to add items to the changed items list (only for edit/delete)
    const addChangedItem = (id: string, actionType: ActionType) => {
        setChangedItems(prev => [
            ...prev.filter(item => item.id !== id), // Remove any existing entries for this ID
            { id, actionType, timestamp: Date.now() }
        ]);
    };

    // Function to add items to being deleted list
    const addDeletingItem = (id: string) => {
        setDeletingItems(prev => [...prev, id]);
    };

    // Function to remove item from being deleted list
    const removeDeletingItem = (id: string) => {
        setDeletingItems(prev => prev.filter(itemId => itemId !== id));
    };

    // Function to determine row class based on changed status
    const getRowClassName = (itemId: string) => {
        // First check if the item is being deleted
        if (deletingItems.includes(itemId)) {
            return 'highlight-row-deleted';
        }

        // Then check for other changes
        const changedItem = changedItems.find(item => item.id === itemId);
        if (!changedItem) return '';

        switch (changedItem.actionType) {
            case ActionType.EDITED:
                return 'highlight-row-edited';
            case ActionType.DELETED:
                return 'highlight-row-deleted';
            default:
                return '';
        }
    };

    return {
        changedItems,
        deletingItems,
        addChangedItem,
        addDeletingItem,
        removeDeletingItem,
        getRowClassName
    };
};

// CSS styles for the highlight effects - can be imported where needed
export const HighlightStyles = () => (
    <style jsx global>{`
        .highlight-row-edited {
            background-color: rgba(255, 196, 0, 0.3) !important;
        }
        .highlight-row-deleted {
            background-color: rgba(255, 73, 73, 0.3) !important;
        }
    `}</style>
); 