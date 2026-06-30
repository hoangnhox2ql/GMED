import React from 'react';

import { showDeleteConfirmation } from '@/layout/components/ConfirmDialogComponent';
import { HighlightStyles } from '@/layout/components/RowHighlightEffects';

import KeyDetailDialog from './KeyDetailDialog';
import KeyAddDialog from './KeyAddDialog';
import KeyRenewDialog from './KeyRenewDialog';
import KeyTable from './KeyTable';
import { useKeyManagement } from '../../hooks/useKeyManagement';
import { formatDate } from '@/modules/base/utils/base.utils';
import { KeyData } from '../../types/key.types';

const KeyManagement = () => {
    const {
        totalRecords,
        loading,
        lazyParams,
        setLazyParams,
        dialogVisible,
        setDialogVisible,
        addDialogVisible,
        setAddDialogVisible,
        renewDialogVisible,
        setRenewDialogVisible,
        selectedRow,
        setSelectedRow,
        renewDays,
        setRenewDays,
        renewDaysError,
        keys,
        newKey,
        newKeyError,
        searchValue,
        setSearchValue,
        selectedStatus,
        setSelectedStatus,
        handleNewKeyChange,
        handleRenewDaysChange,
        createKeys,
        confirmDeleteKey,
        extendLifetime,
        handleSearch,
        handleResetFilters,
        rowClassName
    } = useKeyManagement();

    const onPage = (event: any) => {
        const newPage = Math.max(1, Math.floor(event.first / event.rows) + 1);
        setLazyParams((prev: any) => ({
            ...prev,
            page: newPage,
            rows: event.rows,
            first: event.first
        }));
    };

    const onSort = (event: any) => {
        setLazyParams((prev: any) => ({
            ...prev,
            sortField: event.sortField,
            sortOrder: event.sortOrder
        }));
    };

    const toggleRowExpansion = (rowData: KeyData) => {
        setSelectedRow(rowData);
        setDialogVisible(true);
    };

    const handleEdit = (rowData: KeyData) => {
        setSelectedRow(rowData);
        setRenewDialogVisible(true);
    };

    const handleDelete = (rowData: KeyData) => {
        confirmDeleteKey(rowData, showDeleteConfirmation);
    };

    const handleToggleStatus = (rowData: KeyData) => {
        toggleRowExpansion(rowData);
    };

    return (
        <>
            <HighlightStyles />

            <KeyTable
                keys={keys}
                loading={loading}
                totalRecords={totalRecords}
                lazyParams={lazyParams}
                searchValue={searchValue}
                selectedStatus={selectedStatus}
                onPage={onPage}
                onSort={onSort}
                setSearchValue={setSearchValue}
                setSelectedStatus={setSelectedStatus}
                onSearch={handleSearch}
                onReset={handleResetFilters}
                onAdd={() => {
                    setSelectedRow(null);
                    setAddDialogVisible(true);
                }}
                onEdit={handleEdit}
                onDelete={handleDelete}
                onToggleStatus={handleToggleStatus}
                getRowClassName={rowClassName}
                rowsPerPageOptions={[5, 10, 20, 50, 100]}
            />
            
            <KeyDetailDialog
                visible={dialogVisible}
                onHide={() => setDialogVisible(false)}
                selectedRow={selectedRow}
                formatDate={formatDate}
            />
            
            <KeyAddDialog
                visible={addDialogVisible}
                onHide={() => setAddDialogVisible(false)}
                newKey={newKey}
                handleNewKeyChange={handleNewKeyChange}
                newKeyError={newKeyError}
                createKeys={createKeys}
                setAddDialogVisible={setAddDialogVisible}
            />
            
            <KeyRenewDialog
                visible={renewDialogVisible}
                onHide={() => {
                    setRenewDialogVisible(false);
                    setRenewDays(null);
                }}
                renewDays={renewDays}
                handleRenewDaysChange={handleRenewDaysChange}
                renewDaysError={renewDaysError}
                extendLifetime={extendLifetime}
                setRenewDialogVisible={setRenewDialogVisible}
                setRenewDays={setRenewDays}
            />
            

        </>
    );
};

export default KeyManagement; 