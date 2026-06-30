import GenericButton from './GenericButton';

const DeleteButton = ({ label, onClick, permissions, selected }: { label: string; onClick: () => void; permissions: string[]; selected: any[] }) => {
    return <GenericButton label={label} icon="pi pi-lock" onClick={onClick} permissions={permissions} disabled={!selected || !selected.length} style={{ width: '100px', height: '40px' }} severity="danger" />;
};

export default DeleteButton;
