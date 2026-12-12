import type { Field, Values } from "../../types/checkout";

interface FieldsProps {
    fields: Field[];
    values?: Values;
    errors?: Values;
    onChange?: (id: string, value: string) => void;
}

export default function CheckoutFields({ fields, values, errors = {}, onChange }: FieldsProps) {
    return <div className="checkout-fields">
        {fields.map(field => {
            const props = {
                id: "checkout-" + field.id,
                name: field.id,
                placeholder: field.placeholder,
                value: values ? values[field.id] ?? "" : undefined,
                required: Boolean(values && field.id !== "note"),
                "aria-invalid": Boolean(errors[field.id]),
                "aria-describedby": errors[field.id] ? "error-" + field.id : undefined,
                onChange: onChange ? (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
                    onChange(field.id, event.target.value) : undefined
            };
            return <label
                key={field.id}
                className={field.halfWidth ? "checkout-field checkout-half" : "checkout-field"}
            >
                {field.label}
                {field.type === "textarea" ? (
                    <textarea {...props} rows={3} />
                ) : (
                    <input
                        {...props}
                        type={field.type}
                        autoComplete={field.autoComplete}
                        inputMode={field.numericKeyboard ? "numeric" : undefined}
                        maxLength={field.maxLength}
                    />
                )}
                {errors[field.id] && <small className="checkout-field-error" id={"error-" + field.id}>{errors[field.id]}</small>}
            </label>;
        })}
    </div>;
}
