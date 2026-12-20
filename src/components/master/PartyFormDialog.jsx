import { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import FormField, { FormSection } from './FormField';
import { INDIA_STATES } from '@/lib/indiaStates';
import { isIndia, isIran, isUae, validateParty } from '@/lib/validators';
import { apiError } from '@/lib/utils';
import { useBranch } from '@/context/AuthContext';

const COMMON = {
  contactPerson: '', mobileNo: '', panNo: '', address: '', address1: '', address2: '',
  city: '', pincode: '', state: '', stateCode: '', country: 'India', email1: '', email2: '', gstNo: '', mail: true,
  trn: '', emirate: '', poBox: '',
};

/** Add / Edit form for Client and Consignee masters. */
export default function PartyFormDialog({ open, onClose, onSaved, api, record, config, isAdmin }) {
  const { label, codeField, nameField, isConsignee } = config;
  const toast = useToast();
  const editing = Boolean(record);
  // Dubai: TRN, emirate and P.O. Box in place of GST, PAN, state and PIN. Bandar Abbas: Tax No, province and P.O. Box.
  const branch = useBranch();
  const vat = branch.isVat;
  const iran = branch.isIran;
  const region = branch.regionWord;

  const blank = { [nameField]: '', ...COMMON, ...(vat ? { country: branch.country } : {}), ...(isConsignee ? { contactNo: '', serviceTaxNo: '' } : {}) };
  const [form, setForm] = useState(blank);
  const [portalPassword, setPortalPassword] = useState('');
  const [errors, setErrors] = useState([]);
  const [busy, setBusy] = useState(false);
  const errorRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const initial = { ...blank };
    if (record) for (const k of Object.keys(initial)) if (record[k] != null) initial[k] = record[k];
    setForm(initial);
    setPortalPassword('');
    setErrors([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, record]);

  // Errors render at the top of a long form; bring them into view.
  useEffect(() => {
    if (errors.length) errorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [errors]);

  const india = isIndia(form.country);
  const set = (key) => (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm((f) => ({ ...f, [key]: value }));
  };

  const onStateChange = (e) => {
    const s = INDIA_STATES.find((x) => x.name === e.target.value);
    setForm((f) => ({ ...f, state: e.target.value, stateCode: s?.code || '' }));
  };

  const submit = async (e) => {
    e.preventDefault();
    const data = { ...form };
    const errs = [];
    if (!String(data[nameField]).trim()) errs.push(`${label} Name is required`);
    errs.push(...validateParty(data, { defaultCountry: branch.country || 'India', countryCode: branch.countryCode, regions: branch.regions }));
    if (!editing && portalPassword && portalPassword.length < 6) {
      errs.push('Portal password must be at least 6 characters');
    }
    if (errs.length) {
      setErrors(errs);
      return;
    }

    setBusy(true);
    setErrors([]);
    try {
      const saved = editing
        ? await api.update(record._id, data)
        : await api.create({ ...data, ...(isAdmin && portalPassword ? { portalPassword } : {}) });
      toast.success(`${label} ${saved[codeField]} ${editing ? 'updated' : 'created'}`);
      onSaved();
    } catch (err) {
      setErrors(err?.response?.data?.details || [apiError(err)]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={busy ? undefined : onClose}
      title={editing ? `Edit ${label} – ${record[codeField]}` : `New ${label}`}
      description={editing ? undefined : `${label} Code and portal User ID are generated automatically.`}
      className="max-w-4xl"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button type="submit" form="party-form" disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {editing ? 'Save changes' : `Create ${label}`}
          </Button>
        </>
      }
    >
      <form id="party-form" onSubmit={submit} className="space-y-6" noValidate>
        {errors.length > 0 && (
          <ul ref={errorRef} className="list-inside list-disc rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {errors.map((m) => <li key={m}>{m}</li>)}
          </ul>
        )}

        <FormSection title="Basic details">
          <FormField label={`${label} Name`} htmlFor="name" required className="lg:col-span-2">
            <Input id="name" value={form[nameField]} onChange={set(nameField)} autoFocus />
          </FormField>
          <FormField label="Contact Person" htmlFor="contactPerson">
            <Input id="contactPerson" value={form.contactPerson} onChange={set('contactPerson')} />
          </FormField>
          {isConsignee && (
            <FormField label="Contact No" htmlFor="contactNo">
              <Input id="contactNo" value={form.contactNo} onChange={set('contactNo')} />
            </FormField>
          )}
          <FormField label="Mobile No" htmlFor="mobileNo" hint={iran ? 'e.g. +98 912 345 6789' : vat ? 'e.g. +971 50 123 4567' : 'e.g. +91 98765 43210'}>
            <Input id="mobileNo" value={form.mobileNo} onChange={set('mobileNo')} />
          </FormField>
        </FormSection>

        <FormSection title="Address">
          <FormField label="Address" htmlFor="address" className="lg:col-span-3">
            <Input id="address" value={form.address} onChange={set('address')} />
          </FormField>
          <FormField label="Address #1" htmlFor="address1" className="lg:col-span-3 sm:col-span-2">
            <Input id="address1" value={form.address1} onChange={set('address1')} />
          </FormField>
          <FormField label="Address #2" htmlFor="address2" className="lg:col-span-3 sm:col-span-2">
            <Input id="address2" value={form.address2} onChange={set('address2')} />
          </FormField>
          <FormField label="City" htmlFor="city">
            <Input id="city" value={form.city} onChange={set('city')} />
          </FormField>
          {vat ? (
            <>
              <FormField label="P.O. Box" htmlFor="poBox">
                <Input id="poBox" value={form.poBox} onChange={set('poBox')} maxLength={12} className="uppercase" />
              </FormField>
              <FormField label="Country" htmlFor="country">
                <Input id="country" value={form.country} onChange={set('country')} />
              </FormField>
              <FormField label={region} htmlFor="emirate">
                {(iran ? isIran : isUae)(form.country) ? (
                  <Select id="emirate" value={form.emirate} onChange={set('emirate')}>
                    <option value="">Select {region.toLowerCase()}…</option>
                    {branch.regions.map((x) => <option key={x} value={x}>{x}</option>)}
                  </Select>
                ) : (
                  <Input id="emirate" value={form.emirate} onChange={set('emirate')} placeholder="State / region" />
                )}
              </FormField>
            </>
          ) : (
          <>
          <FormField label="Pincode" htmlFor="pincode">
            <Input id="pincode" value={form.pincode} onChange={set('pincode')} inputMode="numeric" maxLength={india ? 6 : 12} />
          </FormField>
          <FormField label="Country" htmlFor="country">
            <Input id="country" value={form.country} onChange={set('country')} />
          </FormField>
          <FormField label="State" htmlFor="state">
            {india ? (
              <Select id="state" value={form.state} onChange={onStateChange}>
                <option value="">Select state…</option>
                {INDIA_STATES.map((s) => <option key={s.code} value={s.name}>{s.name}</option>)}
              </Select>
            ) : (
              <Input id="state" value={form.state} onChange={set('state')} />
            )}
          </FormField>
          <FormField label="State Code" htmlFor="stateCode" hint={india ? 'Filled from the state (GST code)' : undefined}>
            <Input id="stateCode" value={form.stateCode} onChange={set('stateCode')} readOnly={india} className={india ? 'bg-muted' : ''} />
          </FormField>
          </>
          )}
        </FormSection>

        <FormSection title="Tax details">
          {vat ? (
            <FormField label={iran ? 'Tax No' : 'TRN (VAT Registration No)'} htmlFor="trn" hint={iran ? '5 to 20 letters, digits or dashes' : '15 digits'}>
              <Input id="trn" value={form.trn} onChange={set('trn')} inputMode={iran ? undefined : 'numeric'} maxLength={iran ? 20 : 15} className={iran ? 'uppercase' : undefined} />
            </FormField>
          ) : (
          <>
          <FormField label="PAN No" htmlFor="panNo" hint="e.g. ABCDE1234F">
            <Input id="panNo" value={form.panNo} onChange={set('panNo')} maxLength={10} className="uppercase" />
          </FormField>
          <FormField label="GST No" htmlFor="gstNo" hint="15-character GSTIN">
            <Input id="gstNo" value={form.gstNo} onChange={set('gstNo')} maxLength={15} className="uppercase" />
          </FormField>
          {isConsignee && (
            <FormField label="Service Tax No" htmlFor="serviceTaxNo">
              <Input id="serviceTaxNo" value={form.serviceTaxNo} onChange={set('serviceTaxNo')} className="uppercase" />
            </FormField>
          )}
          </>
          )}
        </FormSection>

        <FormSection title="Email & portal">
          <FormField label="Email ID 1" htmlFor="email1">
            <Input id="email1" type="email" value={form.email1} onChange={set('email1')} />
          </FormField>
          <FormField label="Email ID 2" htmlFor="email2">
            <Input id="email2" type="email" value={form.email2} onChange={set('email2')} />
          </FormField>
          <FormField label="Mail" htmlFor="mail" hint="Send emails to this party">
            <label className="flex h-9 items-center gap-2 text-sm">
              <input id="mail" type="checkbox" checked={form.mail} onChange={set('mail')} className="h-4 w-4 accent-primary" />
              {form.mail ? 'Yes (Y)' : 'No (N)'}
            </label>
          </FormField>

          {editing ? (
            <FormField label="Portal login" className="lg:col-span-3">
              <p className="text-sm text-slate-600">
                User ID <span className="font-mono font-medium">{record.portalUserId || record[codeField]}</span> · Password{' '}
                {record.portalPasswordSet ? 'set' : 'not set'}
                {isAdmin && ' (use the key icon in the list to reset it)'}
              </p>
            </FormField>
          ) : (
            isAdmin && (
              <FormField label="Portal Password" htmlFor="portalPassword" hint="Optional. Min 6 characters. Only Admin can set or reset it.">
                <Input
                  id="portalPassword"
                  type="password"
                  autoComplete="new-password"
                  value={portalPassword}
                  onChange={(e) => setPortalPassword(e.target.value)}
                />
              </FormField>
            )
          )}
        </FormSection>
      </form>
    </Dialog>
  );
}
