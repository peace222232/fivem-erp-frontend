import PartyMaster from '@/components/master/PartyMaster';

// Column order follows the reference Consignee's Detail screen.
const config = {
  label: 'Consignee',
  path: 'consignees',
  codeField: 'consigneeCode',
  nameField: 'consigneeName',
  isConsignee: true,
  columns: [
    { key: 'consigneeCode', label: 'Consignee Code', className: 'font-mono font-medium' },
    { key: 'consigneeName', label: 'Consignee Name', className: 'font-medium' },
    { key: 'contactPerson', label: 'Contact Person' },
    { key: 'contactNo', label: 'Contact No' },
    { key: 'mobileNo', label: 'Mobile No' },
    { key: 'panNo', label: 'PAN No', className: 'font-mono' },
    { key: 'serviceTaxNo', label: 'Service Tax No', className: 'font-mono' },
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

export default function ConsigneeMaster() {
  return <PartyMaster config={config} />;
}
