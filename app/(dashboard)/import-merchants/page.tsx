import ImportMerchantsForm from './import-merchants-form';

export const instant = false;

export default function ImportMerchantsPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">
        Merchant punten importeren
      </h1>
      <ImportMerchantsForm />
    </div>
  );
}