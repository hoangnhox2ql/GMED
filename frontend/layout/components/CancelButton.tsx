import GenericButton from './GenericButton';

const CancelButton = ({ label, onClick }: { label: string; onClick: () => void }) => {
    return <GenericButton label={label} onClick={onClick} className="p-button-text" style={{ width: '200px' }} />;
};

export default CancelButton;
