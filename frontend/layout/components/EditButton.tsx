import GenericButton from './GenericButton';

const EditButton = ({ label, onClick, permissions }: { label: string; onClick: () => void; permissions: string[] }) => {
    return <GenericButton label={label} icon="pi pi-pencil" className="p-button-rounded p-button-success mr-2" onClick={onClick} permissions={permissions} />;
};

export default EditButton;
