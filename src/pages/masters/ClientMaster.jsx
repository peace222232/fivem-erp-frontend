import PartyMaster from '@/components/master/PartyMaster';

// Column order follows the reference Client's Detail screen.
const config = {
  label: 'Client',
  path: 'clients',
  codeField: 'partyCode',
  nameField: 'partyName',
  isConsignee: false,
  columns: [
    { key: 'partyCode', label: 'Party Code', className: 'font-mono font-medium' },
    { key: 'partyName', label: 'Party Name', className: 'font-medium' },
    { key: 'contactPerson', label: 'Contact Person' },
    { key: 'mobileNo', label: 'Mobile No' },
    { key: 'panNo', label: 'PAN No', className: 'font-mono' },
    { key: 'address', label: 'Address', className: 'max-w-xs truncate' },
    { key: 'address1', label: 'Address #1', className: 'max-w-xs truncate' },
    { key: 'address2', label: 'Address #2', className: 'max-w-xs truncate' },
    { key: 'city', label: 'City' },
    { key: 'pincode', label: 'Pincode' },
    { key: 'state', label: 'State' },
    { key: 'country', label: 'Country' },
    { key: 'email1', label: 'Email ID 1' },
    { key: 'email2', label: 'Email ID 2' },
    { key: 'stateCode', label: 'State Code' },
    { key: 'gstNo', label: 'GST No', className: 'font-mono' },
  ],
};

export default function ClientMaster() {
  return <PartyMaster config={config} />;
}
