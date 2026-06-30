import GenericButton from './GenericButton';

const SaveButton = ({ label, onClick, permissions }: { label: string; onClick: () => void; permissions: string[] }) => {
    return <GenericButton
        label={label}
        style={{ backgroundColor: 'white', minWidth: '200px', borderColor: '#0ea5e9', color: '#0ea5e9' }}
        onClick={onClick}
        permissions={permissions} />;
};

export default SaveButton;