import React, { useEffect, useState } from 'react';
import { Plus, History, Edit3 } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { formatBDT } from '../utils/accounting';

interface MaterialsLibraryViewProps {
  mode: 'materials' | 'rates';
}

export const MaterialsLibraryView: React.FC<MaterialsLibraryViewProps> = ({ mode }) => {
  const [materials, setMaterials] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [recipes, setRecipes] = useState<any[]>([]);
  const [tab, setTab] = useState<'materials' | 'categories' | 'recipes'>('materials');
  const [search, setSearch] = useState('');

  const [showAddMat, setShowAddMat] = useState(false);
  const [matForm, setMatForm] = useState({
    name: '',
    categoryName: 'Plywood & Boards',
    brand: '',
    origin: 'Bangladesh',
    grade: 'BWP Marine',
    thickness: '18mm',
    unit: 'SFT',
    specification: '',
    purchaseRate: '850',
    labourRate: '300',
    recommendedSellingRate: '1500',
    supplierId: '',
  });

  const [rateModalMat, setRateModalMat] = useState<any>(null);
  const [rateForm, setRateForm] = useState({
    purchaseRate: '',
    labourRate: '',
    recommendedSellingRate: '',
    reason: 'Updated supplier quotation',
  });

  const [catForm, setCatForm] = useState({
    name: '',
    groupName: 'Furniture and Joinery',
    defaultCalcMethod: 'face_area',
    defaultUnit: 'SFT',
  });

  const [recipeForm, setRecipeForm] = useState({
    workCategory: 'Kitchen upper cabinet',
    name: '',
    outputUnit: 'SFT',
    description: '',
    materialName: '18mm Marine BWP Plywood',
    componentUnit: 'Sheet',
    qtyPerOutputUnit: '0.035',
    wastagePct: '5',
  });

  const loadData = async () => {
    const [mRows, cRows, sRows, rRows] = await Promise.all([
      apiFetch('/api/materials'),
      apiFetch('/api/categories'),
      apiFetch('/api/suppliers'),
      apiFetch('/api/material-recipes').catch(() => []),
    ]);
    setMaterials(mRows);
    setCategories(cRows);
    setSuppliers(sRows);
    setRecipes(rRows);
    if (sRows.length > 0 && !matForm.supplierId) {
      setMatForm((f) => ({ ...f, supplierId: sRows[0].id }));
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/materials', {
      method: 'POST',
      body: JSON.stringify(matForm),
    });
    setShowAddMat(false);
    setMatForm({ ...matForm, name: '', specification: '' });
    await loadData();
  };

  const handleUpdateRate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rateModalMat) return;
    await apiFetch(`/api/materials/${rateModalMat.id}/rate`, {
      method: 'POST',
      body: JSON.stringify(rateForm),
    });
    setRateModalMat(null);
    await loadData();
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/categories', {
      method: 'POST',
      body: JSON.stringify(catForm),
    });
    setCatForm({ ...catForm, name: '' });
    await loadData();
  };

  const handleCreateRecipe = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/material-recipes', {
      method: 'POST',
      body: JSON.stringify({
        workCategory: recipeForm.workCategory,
        name: recipeForm.name,
        outputUnit: recipeForm.outputUnit,
        description: recipeForm.description,
        items: [
          {
            materialName: recipeForm.materialName,
            unit: recipeForm.componentUnit,
            qtyPerOutputUnit: Number(recipeForm.qtyPerOutputUnit) || 1,
            wastagePct: Number(recipeForm.wastagePct) || 5,
          },
        ],
      }),
    });
    setRecipeForm((f) => ({ ...f, name: '', description: '' }));
    await loadData();
  };

  const filteredMats = materials.filter(
    (m) =>
      m.name.toLowerCase().includes(search.toLowerCase()) ||
      m.code.toLowerCase().includes(search.toLowerCase()) ||
      m.categoryName.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="font-display text-xl font-bold text-[#0F172A] dark:text-white">
            {mode === 'rates' ? 'Rate Library & Supplier Comparisons' : 'Material & Work Category Library'}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Maintain actual supplier rates and specifications. Updating rates logs history without altering approved historical BOQs.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs">
            <button
              type="button"
              onClick={() => setTab('materials')}
              className={`px-3 py-1.5 rounded-md font-semibold ${
                tab === 'materials' ? 'bg-white dark:bg-slate-900 text-[#0F172A] dark:text-white' : 'text-slate-500'
              }`}
            >
              Materials &amp; Rates
            </button>
            <button
              type="button"
              onClick={() => setTab('categories')}
              className={`px-3 py-1.5 rounded-md font-semibold ${
                tab === 'categories' ? 'bg-white dark:bg-slate-900 text-[#0F172A] dark:text-white' : 'text-slate-500'
              }`}
            >
              Work Categories ({categories.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('recipes')}
              className={`px-3 py-1.5 rounded-md font-semibold ${
                tab === 'recipes' ? 'bg-white dark:bg-slate-900 text-[#0F172A] dark:text-white' : 'text-slate-500'
              }`}
            >
              Material Recipes ({recipes.length})
            </button>
          </div>
          <button
            type="button"
            onClick={() => setShowAddMat(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#2563EB] text-white text-xs font-semibold"
          >
            <Plus className="w-4 h-4" />
            <span>Add Material</span>
          </button>
        </div>
      </div>

      {tab === 'materials' ? (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="p-4 border-b border-slate-100 dark:border-slate-800">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search material code, name, or category..."
              className="w-full max-w-sm px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
            />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60">
                  <th className="py-2.5 px-4">Code</th>
                  <th className="py-2.5 px-4">Material &amp; Specification</th>
                  <th className="py-2.5 px-4">Brand / Origin</th>
                  <th className="py-2.5 px-4">Unit</th>
                  <th className="py-2.5 px-4 text-right">Purchase Rate</th>
                  <th className="py-2.5 px-4 text-right">Labour Rate</th>
                  <th className="py-2.5 px-4 text-right">Rec. Selling</th>
                  <th className="py-2.5 px-4">Supplier</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredMats.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-mono font-semibold text-[#2563EB]">{m.code}</td>
                    <td className="py-3 px-4">
                      <div className="font-semibold">{m.name}</div>
                      <div className="text-slate-500">{m.categoryName} · {m.grade} · {m.thickness}</div>
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{m.brand} ({m.origin})</td>
                    <td className="py-3 px-4 font-mono">{m.unit}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {m.preferredRate ? formatBDT(m.preferredRate.purchaseRate) : '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {m.preferredRate ? formatBDT(m.preferredRate.labourRate) : '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-[#10B981] tabular-nums">
                      {m.preferredRate ? formatBDT(m.preferredRate.recommendedSellingRate) : '—'}
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                      {m.preferredRate?.supplierName || 'Standard'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setRateModalMat(m);
                          setRateForm({
                            purchaseRate: m.preferredRate?.purchaseRate || '0',
                            labourRate: m.preferredRate?.labourRate || '0',
                            recommendedSellingRate: m.preferredRate?.recommendedSellingRate || '0',
                            reason: 'Supplier market update',
                          });
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Update Rate</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : tab === 'categories' ? (
        <div className="space-y-4">
          <form onSubmit={handleCreateCategory} className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-wrap gap-3 text-xs">
            <input
              required
              value={catForm.name}
              onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
              placeholder="New Interior Work Category Name"
              className="flex-1 min-w-[200px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
            />
            <select
              value={catForm.groupName}
              onChange={(e) => setCatForm({ ...catForm, groupName: e.target.value })}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              <option>Furniture and Joinery</option>
              <option>Civil and Finishing Works</option>
              <option>Electrical and Lighting</option>
              <option>Additional Works</option>
            </select>
            <select
              value={catForm.defaultCalcMethod}
              onChange={(e) => setCatForm({ ...catForm, defaultCalcMethod: e.target.value })}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              <option value="face_area">Face Area (SFT)</option>
              <option value="floor_area">Floor Area (SFT)</option>
              <option value="running_feet">Running Feet (RFT)</option>
              <option value="number">Number (Pcs)</option>
              <option value="lump_sum">Lump Sum (LS)</option>
            </select>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#2563EB] text-white font-semibold">
              Add Category
            </button>
          </form>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            {categories.map((c) => (
              <div key={c.id} className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                <div className="text-slate-500">{c.groupName}</div>
                <div className="font-semibold text-sm mt-0.5">{c.name}</div>
                <div className="font-mono text-[11px] text-[#2563EB] mt-1">
                  {c.code} · {c.defaultCalcMethod} · {c.defaultUnit}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <form
            onSubmit={handleCreateRecipe}
            className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-6 gap-2.5 text-xs"
          >
            <input
              required
              value={recipeForm.name}
              onChange={(e) => setRecipeForm({ ...recipeForm, name: e.target.value })}
              placeholder="Recipe Name (e.g. Standard Kitchen Box) *"
              className="md:col-span-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
            />
            <input
              required
              value={recipeForm.workCategory}
              onChange={(e) => setRecipeForm({ ...recipeForm, workCategory: e.target.value })}
              placeholder="Work Category *"
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
            />
            <input
              required
              value={recipeForm.materialName}
              onChange={(e) => setRecipeForm({ ...recipeForm, materialName: e.target.value })}
              placeholder="Primary Material *"
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
            />
            <div className="flex gap-1.5">
              <input
                type="number"
                step="0.001"
                value={recipeForm.qtyPerOutputUnit}
                onChange={(e) => setRecipeForm({ ...recipeForm, qtyPerOutputUnit: e.target.value })}
                placeholder="Qty/Unit"
                className="w-20 px-2 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
              />
              <input
                value={recipeForm.componentUnit}
                onChange={(e) => setRecipeForm({ ...recipeForm, componentUnit: e.target.value })}
                placeholder="Unit"
                className="flex-1 px-2 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
              />
            </div>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#10B981] text-white font-semibold">
              Save Recipe
            </button>
          </form>

          <div className="grid md:grid-cols-2 gap-4 text-xs">
            {recipes.map((r) => (
              <div key={r.id} className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-semibold text-[#2563EB]">
                    {r.code} · {r.workCategory}
                  </span>
                  <span className="text-slate-400">Output: {r.outputUnit}</span>
                </div>
                <div className="font-display font-bold text-sm">{r.name}</div>
                {r.description && <div className="text-slate-500">{r.description}</div>}
                <div className="border-t border-slate-100 dark:border-slate-800 pt-2 space-y-1">
                  {(r.items || []).map((it: any) => (
                    <div key={it.id} className="flex justify-between font-mono tabular-nums">
                      <span className="font-sans text-slate-700 dark:text-slate-200">{it.materialName}</span>
                      <span className="text-slate-500">
                        {it.qtyPerOutputUnit} {it.unit} / {r.outputUnit} (+{it.wastagePct}% waste)
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add Material Modal */}
      {showAddMat && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form
            onSubmit={handleCreateMaterial}
            className="w-full max-w-lg rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-3 text-xs"
          >
            <h3 className="font-display text-base font-bold">Add Material &amp; Supplier Rate</h3>
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block font-semibold mb-1">Material Name</label>
                <input
                  required
                  value={matForm.name}
                  onChange={(e) => setMatForm({ ...matForm, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Category</label>
                <input
                  value={matForm.categoryName}
                  onChange={(e) => setMatForm({ ...matForm, categoryName: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Supplier</label>
                <select
                  value={matForm.supplierId}
                  onChange={(e) => setMatForm({ ...matForm, supplierId: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Purchase Rate (BDT)</label>
                <input
                  type="number"
                  value={matForm.purchaseRate}
                  onChange={(e) => setMatForm({ ...matForm, purchaseRate: e.target.value })}
                  className="w-full px-3 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Labour Rate (BDT)</label>
                <input
                  type="number"
                  value={matForm.labourRate}
                  onChange={(e) => setMatForm({ ...matForm, labourRate: e.target.value })}
                  className="w-full px-3 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Recommended Selling Rate (BDT)</label>
                <input
                  type="number"
                  value={matForm.recommendedSellingRate}
                  onChange={(e) => setMatForm({ ...matForm, recommendedSellingRate: e.target.value })}
                  className="w-full px-3 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Unit</label>
                <select
                  value={matForm.unit}
                  onChange={(e) => setMatForm({ ...matForm, unit: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <option>SFT</option>
                  <option>RFT</option>
                  <option>CFT</option>
                  <option>Pcs</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAddMat(false)} className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#2563EB] text-white font-semibold">
                Save Material
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Update Rate + History Modal */}
      {rateModalMat && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form
            onSubmit={handleUpdateRate}
            className="w-full max-w-md rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-3.5 text-xs"
          >
            <h3 className="font-display text-base font-bold">Update Rate: {rateModalMat.name}</h3>
            <p className="text-slate-500">Approved historical BOQs will remain snapshotted and unchanged.</p>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block font-semibold mb-1">Purchase</label>
                <input
                  type="number"
                  value={rateForm.purchaseRate}
                  onChange={(e) => setRateForm({ ...rateForm, purchaseRate: e.target.value })}
                  className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Labour</label>
                <input
                  type="number"
                  value={rateForm.labourRate}
                  onChange={(e) => setRateForm({ ...rateForm, labourRate: e.target.value })}
                  className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Selling</label>
                <input
                  type="number"
                  value={rateForm.recommendedSellingRate}
                  onChange={(e) => setRateForm({ ...rateForm, recommendedSellingRate: e.target.value })}
                  className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold mb-1">Reason</label>
              <input
                value={rateForm.reason}
                onChange={(e) => setRateForm({ ...rateForm, reason: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
              />
            </div>

            {rateModalMat.history?.length > 0 && (
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1 max-h-32 overflow-y-auto">
                <div className="font-semibold flex items-center gap-1 text-slate-500">
                  <History className="w-3.5 h-3.5" />
                  <span>Rate History</span>
                </div>
                {rateModalMat.history.map((h: any) => (
                  <div key={h.id} className="text-[11px] flex justify-between text-slate-500">
                    <span>{h.changedBy}: {formatBDT(h.previousPurchaseRate)} → {formatBDT(h.newPurchaseRate)}</span>
                    <span className="font-mono">{new Date(h.changedAt).toLocaleDateString()}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setRateModalMat(null)} className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#10B981] text-white font-semibold">
                Save Rate
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
