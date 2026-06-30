import GenericButton from './GenericButton';

const ExportButton = ({ label, onClick, permissions }: { label: string; onClick: () => void; permissions: string[] }) => {
    return <GenericButton label={label} icon="pi pi-upload" className="p-button-help" onClick={onClick} permissions={permissions} />;
};

export default ExportButton;