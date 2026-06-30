export interface TestCatalogueManagerProps {
    // Add any props that might be needed in the future
    className?: string;
}

export interface TestCatalogueManagerState {
    dialogVisible: boolean;
    editMode: boolean;
    selectedCatalogue: any | null;
}
