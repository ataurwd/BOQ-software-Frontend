import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, History, Edit3, Trash2 } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { formatBDT } from '../utils/accounting';
import { TableSkeleton } from './Skeleton';

interface MaterialsLibraryViewProps {
  mode: 'materials' | 'rates';
  openCreate?: boolean;
  createKey?: string;
}

export const MaterialsLibraryView: React.FC<MaterialsLibraryViewProps> = ({ mode, openCreate, createKey }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [materials, setMaterials] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [recipes, setRecipes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'materials' | 'categories' | 'recipes'>(
    (searchParams.get('tab') as any) || 'materials'
  );
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');

  const [showAddMat, setShowAddMat] = useState(Boolean(openCreate));
  const [matForm, setMatForm] = useState({
    code: '',
    name: '',
    categoryName: '',
    brand: '',
    origin: '',
    grade: '',
    thickness: '',
    unit: 'SFT',
    specification: '',
    purchaseRate: '0',
    labourRate: '0',
    installationRate: '0',
    transportCost: '0',
    recommendedSellingRate: '0',
    minSellingRate: '0',
    markupPct: '0',
    supplierId: '',
  });

  const [rateModalMat, setRateModalMat] = useState<any>(null);
  const [rateForm, setRateForm] = useState({
    purchaseRate: '',
    labourRate: '',
    installationRate: '0',
    transportCost: '0',
    recommendedSellingRate: '',
    minSellingRate: '0',
    markupPct: '0',
    reason: 'Updated supplier quotation',
  });

  const [catForm, setCatForm] = useState({
    code: '',
    name: '',
    groupName: '',
    defaultCalcMethod: 'face_area',
    defaultUnit: 'SFT',
    description: '',
  });

  const [recipeForm, setRecipeForm] = useState({
    workCategory: '',
    name: '',
    outputUnit: 'SFT',
    description: '',
    items: [
      {
        materialName: '',
        unit: 'Sheet',
        qtyPerOutputUnit: '',
        wastagePct: '5',
      },
    ],
  });

  useEffect(() => {
    const tParam = searchParams.get('tab');
    if (tParam === 'materials' || tParam === 'categories' || tParam === 'recipes') {
      setTab(tParam);
    }
  }, [searchParams]);

  useEffect(() => {
    if (openCreate) {
      setTab('materials');
      setShowAddMat(true);
    }
  }, [openCreate, createKey]);

  const switchTab = (nextTab: 'materials' | 'categories' | 'recipes') => {
    setTab(nextTab);
    const next = new URLSearchParams(searchParams);
    next.set('tab', nextTab);
    setSearchParams(next, { replace: true });
  };

  const closeAddMat = () => {
    setShowAddMat(false);
    setError('');
    if (new URLSearchParams(location.search).has('new')) {
      navigate(location.pathname, { replace: true });
    }
  };

  const loadData = async () => {
    setError('');
    setLoading(true);
    try {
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
      setMatForm((f) => ({
        ...f,
        supplierId: f.supplierId || (sRows.length > 0 ? sRows[0].id : ''),
        categoryName: f.categoryName || (cRows.length > 0 ? cRows[0].name : ''),
      }));
      setCatForm((f) => ({
        ...f,
        groupName: f.groupName || (cRows.length > 0 ? cRows[0].groupName || '' : ''),
      }));
      setRecipeForm((f) => ({
        ...f,
        workCategory: f.workCategory || (cRows.length > 0 ? cRows[0].name : ''),
        items: f.items.map((it, idx) =>
          idx === 0 && !it.materialName && mRows.length > 0 ? { ...it, materialName: mRows[0].name } : it
        ),
      }));
    } catch (err: any) {
      setError(err.message || 'Failed to load material library');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiFetch('/api/materials', {
        method: 'POST',
        body: JSON.stringify({
          ...matForm,
          code: matForm.code.trim() || undefined,
          supplierId: matForm.supplierId || null,
        }),
      });
      closeAddMat();
      setMatForm((f) => ({ ...f, code: '', name: '', specification: '' }));
      await loadData();
    } catch (err: any) {
      setError(err.message || 'Failed to create material');
    }
  };

  const handleUpdateRate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rateModalMat) return;
    setError('');
    try {
      await apiFetch(`/api/materials/${rateModalMat.id}/rate`, {
        method: 'POST',
        body: JSON.stringify(rateForm),
      });
      setRateModalMat(null);
      await loadData();
    } catch (err: any) {
      setError(err.message || 'Failed to update material rate');
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiFetch('/api/categories', {
        method: 'POST',
        body: JSON.stringify({
          ...catForm,
          code: catForm.code.trim() || undefined,
        }),
      });
      setCatForm((f) => ({ ...f, code: '', name: '', description: '' }));
      await loadData();
    } catch (err: any) {
      setError(err.message || 'Failed to add category');
    }
  };

  const handleCreateRecipe = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiFetch('/api/material-recipes', {
        method: 'POST',
        body: JSON.stringify({
          workCategory: recipeForm.workCategory,
          name: recipeForm.name,
          outputUnit: recipeForm.outputUnit,
          description: recipeForm.description,
          items: recipeForm.items
            .filter((it) => it.materialName.trim())
            .map((it) => ({
              materialName: it.materialName.trim(),
              unit: it.unit || 'Pcs',
              qtyPerOutputUnit: Number(it.qtyPerOutputUnit) || 1,
              wastagePct: Number(it.wastagePct) || 5,
            })),
        }),
      });
      setRecipeForm((f) => ({ ...f, name: '', description: '' }));
      await loadData();
    } catch (err: any) {
      setError(err.message || 'Failed to save material recipe');
    }
  };

  const handleDeleteMaterial = async (id: string, name: string) => {
    if (!window.confirm(`Delete material "${name}" and its supplier rate records?`)) return;
    setError('');
    try {
      await apiFetch(`/api/materials/${id}`, { method: 'DELETE' });
      await loadData();
    } catch (err: any) {
      setError(err.message || 'Failed to delete material');
    }
  };

  const handleDeleteCategory = async (id: string, name: string) => {
    if (!window.confirm(`Delete work category "${name}"?`)) return;
    setError('');
    try {
      await apiFetch(`/api/categories/${id}`, { method: 'DELETE' });
      await loadData();
    } catch (err: any) {
      setError(err.message || 'Failed to delete work category');
    }
  };

  const handleDeleteRecipe = async (id: string, name: string) => {
    if (!window.confirm(`Delete material recipe "${name}"?`)) return;
    setError('');
    try {
      await apiFetch(`/api/material-recipes/${id}`, { method: 'DELETE' });
      await loadData();
    } catch (err: any) {
      setError(err.message || 'Failed to delete material recipe');
    }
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

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs">
            <button
              type="button"
              onClick={() => switchTab('materials')}
              className={`px-3 py-1.5 rounded-md font-semibold ${
                tab === 'materials' ? 'bg-white dark:bg-slate-900 text-[#0F172A] dark:text-white' : 'text-slate-500'
              }`}
            >
              Materials &amp; Rates
            </button>
            <button
              type="button"
              onClick={() => switchTab('categories')}
              className={`px-3 py-1.5 rounded-md font-semibold ${
                tab === 'categories' ? 'bg-white dark:bg-slate-900 text-[#0F172A] dark:text-white' : 'text-slate-500'
              }`}
            >
              Work Categories ({categories.length})
            </button>
            <button
              type="button"
              onClick={() => switchTab('recipes')}
              className={`px-3 py-1.5 rounded-md font-semibold ${
                tab === 'recipes' ? 'bg-white dark:bg-slate-900 text-[#0F172A] dark:text-white' : 'text-slate-500'
              }`}
            >
              Material Recipes ({recipes.length})
            </button>
          </div>
          <Link
            to={mode === 'rates' ? '/materials' : '/rates'}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            {mode === 'rates' ? 'Materials View' : 'Rate Comparison'}
          </Link>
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

      {error && !showAddMat && !rateModalMat && (
        <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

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
            {loading ? (
              <TableSkeleton rows={8} cols={8} />
            ) : (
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
                      {m.preferredRate?.supplierId ? (
                        <Link to="/suppliers" className="hover:text-[#2563EB] hover:underline">
                          {m.preferredRate.supplierName}
                        </Link>
                      ) : (
                        m.preferredRate?.supplierName || 'Standard'
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setRateModalMat(m);
                            setRateForm({
                              purchaseRate: m.preferredRate?.purchaseRate || '0',
                              labourRate: m.preferredRate?.labourRate || '0',
                              installationRate: m.preferredRate?.installationRate || '0',
                              transportCost: m.preferredRate?.transportCost || '0',
                              recommendedSellingRate: m.preferredRate?.recommendedSellingRate || '0',
                              minSellingRate: m.preferredRate?.minSellingRate || '0',
                              markupPct: m.preferredRate?.markupPct || '25',
                              reason: 'Supplier market update',
                            });
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Update Rate</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteMaterial(m.id, m.name)}
                          className="p-1.5 rounded-md border border-red-200 dark:border-red-900/60 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                          title={`Delete ${m.name}`}
                          aria-label={`Delete ${m.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            )}
          </div>
        </div>
      ) : tab === 'categories' ? (
        <div className="space-y-4">
          <form onSubmit={handleCreateCategory} className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-6 gap-3 text-xs">
            <input
              value={catForm.code}
              onChange={(e) => setCatForm({ ...catForm, code: e.target.value })}
              placeholder="Code (auto)"
              className="px-3 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
            />
            <input
              required
              value={catForm.name}
              onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
              placeholder="New Interior Work Category Name *"
              className="md:col-span-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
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
              <option value="face_area">Face Area</option>
              <option value="floor_area">Floor Area</option>
              <option value="running_feet">Running Feet</option>
              <option value="cubic_feet">Cubic Feet</option>
              <option value="number">Number</option>
              <option value="lump_sum">Lump Sum</option>
            </select>
            <select
              value={catForm.defaultUnit}
              onChange={(e) => setCatForm({ ...catForm, defaultUnit: e.target.value })}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              <option value="SFT">SFT</option>
              <option value="RFT">RFT</option>
              <option value="CFT">CFT</option>
              <option value="Pcs">Pcs</option>
              <option value="Set">Set</option>
              <option value="LS">LS</option>
            </select>
            <input
              value={catForm.description}
              onChange={(e) => setCatForm({ ...catForm, description: e.target.value })}
              placeholder="Description / default specification"
              className="md:col-span-5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
            />
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#2563EB] text-white font-semibold">
              Add Category
            </button>
          </form>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            {categories.map((c) => (
              <div key={c.id} className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-slate-500">{c.groupName}</div>
                  <div className="font-semibold text-sm mt-0.5">{c.name}</div>
                  {c.description && <div className="text-slate-500 mt-1">{c.description}</div>}
                  <div className="font-mono text-[11px] text-[#2563EB] mt-1">
                    {c.code} · {c.defaultCalcMethod} · {c.defaultUnit}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteCategory(c.id, c.name)}
                  className="p-1.5 rounded border border-red-200 dark:border-red-900/60 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 shrink-0"
                  title={`Delete ${c.name}`}
                  aria-label={`Delete ${c.name}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <form
            onSubmit={handleCreateRecipe}
            className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3 text-xs"
          >
            <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5">
              <input
                required
                value={recipeForm.name}
                onChange={(e) => setRecipeForm({ ...recipeForm, name: e.target.value })}
                placeholder="Recipe Name (e.g. Standard Kitchen Box) *"
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
              />
              <input
                required
                value={recipeForm.workCategory}
                onChange={(e) => setRecipeForm({ ...recipeForm, workCategory: e.target.value })}
                placeholder="Work Category *"
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
              />
              <select
                value={recipeForm.outputUnit}
                onChange={(e) => setRecipeForm({ ...recipeForm, outputUnit: e.target.value })}
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <option value="SFT">Output: SFT</option>
                <option value="RFT">Output: RFT</option>
                <option value="CFT">Output: CFT</option>
                <option value="Pcs">Output: Pcs</option>
              </select>
              <input
                value={recipeForm.description}
                onChange={(e) => setRecipeForm({ ...recipeForm, description: e.target.value })}
                placeholder="Recipe description / notes"
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
              />
            </div>

            <div className="space-y-2">
              {recipeForm.items.map((item, idx) => (
                <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                  <input
                    required
                    value={item.materialName}
                    onChange={(e) => {
                      const next = [...recipeForm.items];
                      next[idx].materialName = e.target.value;
                      setRecipeForm({ ...recipeForm, items: next });
                    }}
                    placeholder="Component Material *"
                    className="sm:col-span-5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                  />
                  <input
                    type="number"
                    step="0.001"
                    min="0"
                    value={item.qtyPerOutputUnit}
                    onChange={(e) => {
                      const next = [...recipeForm.items];
                      next[idx].qtyPerOutputUnit = e.target.value;
                      setRecipeForm({ ...recipeForm, items: next });
                    }}
                    placeholder="Qty / Unit"
                    className="sm:col-span-2 px-3 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                  />
                  <input
                    value={item.unit}
                    onChange={(e) => {
                      const next = [...recipeForm.items];
                      next[idx].unit = e.target.value;
                      setRecipeForm({ ...recipeForm, items: next });
                    }}
                    placeholder="Unit (Sheet/Pcs)"
                    className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                  />
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={item.wastagePct}
                    onChange={(e) => {
                      const next = [...recipeForm.items];
                      next[idx].wastagePct = e.target.value;
                      setRecipeForm({ ...recipeForm, items: next });
                    }}
                    placeholder="Wastage %"
                    className="sm:col-span-2 px-3 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                  />
                  {recipeForm.items.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setRecipeForm({
                          ...recipeForm,
                          items: recipeForm.items.filter((_, i) => i !== idx),
                        })
                      }
                      className="sm:col-span-1 flex justify-center p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() =>
                  setRecipeForm({
                    ...recipeForm,
                    items: [
                      ...recipeForm.items,
                      { materialName: '', unit: 'Pcs', qtyPerOutputUnit: '1', wastagePct: '5' },
                    ],
                  })
                }
                className="text-[#2563EB] font-semibold hover:underline"
              >
                + Add Component
              </button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#10B981] text-white font-semibold">
                Save Recipe
              </button>
            </div>
          </form>

          <div className="grid md:grid-cols-2 gap-4 text-xs">
            {recipes.map((r) => (
              <div key={r.id} className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-semibold text-[#2563EB]">
                    {r.code} · {r.workCategory}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-slate-400">Output: {r.outputUnit}</span>
                    <button
                      type="button"
                      onClick={() => handleDeleteRecipe(r.id, r.name)}
                      className="p-1 rounded border border-red-200 dark:border-red-900/60 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                      title={`Delete ${r.name}`}
                      aria-label={`Delete ${r.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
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
            className="w-full max-w-2xl rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-3 text-xs max-h-[90vh] overflow-y-auto"
          >
            <h3 className="font-display text-base font-bold">Add Material &amp; Supplier Rate</h3>
            {error && (
              <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300">
                {error}
              </div>
            )}
            <div className="grid sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold mb-1">Material Code</label>
                <input
                  value={matForm.code}
                  onChange={(e) => setMatForm({ ...matForm, code: e.target.value })}
                  placeholder="Auto (e.g. MAT-015)"
                  className="w-full px-3 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold mb-1">Material Name *</label>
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
                <label className="block font-semibold mb-1">Brand</label>
                <input
                  value={matForm.brand}
                  onChange={(e) => setMatForm({ ...matForm, brand: e.target.value })}
                  placeholder="e.g. Partex / Akij / Berger"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Origin</label>
                <input
                  value={matForm.origin}
                  onChange={(e) => setMatForm({ ...matForm, origin: e.target.value })}
                  placeholder="Bangladesh / Malaysia / China"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Grade</label>
                <input
                  value={matForm.grade}
                  onChange={(e) => setMatForm({ ...matForm, grade: e.target.value })}
                  placeholder="BWP Marine / MR / Standard"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Thickness / Size</label>
                <input
                  value={matForm.thickness}
                  onChange={(e) => setMatForm({ ...matForm, thickness: e.target.value })}
                  placeholder="e.g. 18mm / 12mm"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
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
                  <option>Sheet</option>
                  <option>Set</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold mb-1">Technical Specification</label>
                <input
                  value={matForm.specification}
                  onChange={(e) => setMatForm({ ...matForm, specification: e.target.value })}
                  placeholder="Finish, core composition, or edge banding detail"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Preferred Supplier</label>
                <select
                  value={matForm.supplierId}
                  onChange={(e) => setMatForm({ ...matForm, supplierId: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <option value="">Standard / Market</option>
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
                <label className="block font-semibold mb-1">Installation / Transport (BDT)</label>
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="number"
                    value={matForm.installationRate}
                    onChange={(e) => setMatForm({ ...matForm, installationRate: e.target.value })}
                    placeholder="Inst."
                    className="w-full px-2 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                  />
                  <input
                    type="number"
                    value={matForm.transportCost}
                    onChange={(e) => setMatForm({ ...matForm, transportCost: e.target.value })}
                    placeholder="Trans."
                    className="w-full px-2 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">Rec. Selling Rate (BDT)</label>
                <input
                  type="number"
                  value={matForm.recommendedSellingRate}
                  onChange={(e) => setMatForm({ ...matForm, recommendedSellingRate: e.target.value })}
                  className="w-full px-3 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Min Selling Rate (BDT)</label>
                <input
                  type="number"
                  value={matForm.minSellingRate}
                  onChange={(e) => setMatForm({ ...matForm, minSellingRate: e.target.value })}
                  className="w-full px-3 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Markup (%)</label>
                <input
                  type="number"
                  step="0.5"
                  value={matForm.markupPct}
                  onChange={(e) => setMatForm({ ...matForm, markupPct: e.target.value })}
                  className="w-full px-3 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={closeAddMat} className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700">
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
            className="w-full max-w-lg rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-3.5 text-xs"
          >
            <h3 className="font-display text-base font-bold">Update Rate: {rateModalMat.name}</h3>
            <p className="text-slate-500">Approved historical BOQs will remain snapshotted and unchanged.</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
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
                <label className="block font-semibold mb-1">Installation</label>
                <input
                  type="number"
                  value={rateForm.installationRate}
                  onChange={(e) => setRateForm({ ...rateForm, installationRate: e.target.value })}
                  className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Transport</label>
                <input
                  type="number"
                  value={rateForm.transportCost}
                  onChange={(e) => setRateForm({ ...rateForm, transportCost: e.target.value })}
                  className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Rec. Selling</label>
                <input
                  type="number"
                  value={rateForm.recommendedSellingRate}
                  onChange={(e) => setRateForm({ ...rateForm, recommendedSellingRate: e.target.value })}
                  className="w-full px-2.5 py-2 font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Min Selling</label>
                <input
                  type="number"
                  value={rateForm.minSellingRate}
                  onChange={(e) => setRateForm({ ...rateForm, minSellingRate: e.target.value })}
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
