interface Props {
  previewUrl: string | null;
  onChange: (file: File | null) => void;
}

export function ImagePicker({ previewUrl, onChange }: Props) {
  return (
    <section>
      <h2>Photo</h2>
      <input
        type="file"
        accept="image/jpeg,image/png"
        capture="environment"
        onChange={(e) => {
          const file = e.target.files?.[0] ?? null;
          onChange(file);
        }}
      />
      {previewUrl && (
        <img className="preview" src={previewUrl} alt="meal preview" />
      )}
    </section>
  );
}
