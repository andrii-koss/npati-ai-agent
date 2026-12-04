export type RecordCompanyFieldProps = {
  options: Array<{ value: string; name: string }>;
  value: string;
  onChange: (value: string) => void;
};

export function RecordCompanyField({ label, placeholder, options, value, onChange, disabled }: RecordCompanyFieldProps & {
  label: string;
  placeholder: string;
  disabled: boolean;
}) {
  return (
    <section>
      <label>
        <span>{label}</span>
        <select required value={value} disabled={disabled} onChange={event => onChange(event.target.value)}>
          <option value="" disabled>{placeholder}</option>
          {options.map(option => <option key={option.value} value={option.value}>{option.name}</option>)}
        </select>
      </label>
    </section>
  );
}
