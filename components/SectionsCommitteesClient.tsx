'use client'

import { useState } from 'react'
import useSWR from 'swr'
import { Plus, Edit2, Trash2, Users, Mail, X } from 'lucide-react'
import ConfirmButton from '@/components/ConfirmButton'

interface Section {
  id: string
  name: string
  description?: string
  active: boolean
  committees: Committee[]
  _count: { customers: number; committees: number }
}

interface Committee {
  id: string
  name: string
  description?: string
  email?: string
  active: boolean
  sectionId: string
  section?: Section
  _count?: { customers: number }
}

interface SectionFormData { name: string; description: string; active: boolean }
interface CommitteeFormData { name: string; description: string; email: string; sectionId: string; active: boolean }

const fetcher = (url: string) => fetch(url).then(r => r.json())

export default function SectionsCommitteesClient() {
  const [showSectionForm, setShowSectionForm] = useState(false)
  const [showCommitteeForm, setShowCommitteeForm] = useState(false)
  const [editingSection, setEditingSection] = useState<Section | null>(null)
  const [editingCommittee, setEditingCommittee] = useState<Committee | null>(null)
  const [sectionError, setSectionError] = useState<string | null>(null)
  const [committeeError, setCommitteeError] = useState<string | null>(null)
  const [savingSection, setSavingSection] = useState(false)
  const [savingCommittee, setSavingCommittee] = useState(false)

  const [sectionForm, setSectionForm] = useState<SectionFormData>({ name: '', description: '', active: true })
  const [committeeForm, setCommitteeForm] = useState<CommitteeFormData>({ name: '', description: '', email: '', sectionId: '', active: true })

  const { data: sections, error, mutate } = useSWR<Section[]>('/api/sections', fetcher)

  function resetSectionForm() { setSectionForm({ name: '', description: '', active: true }); setEditingSection(null); setShowSectionForm(false); setSectionError(null) }
  function resetCommitteeForm() { setCommitteeForm({ name: '', description: '', email: '', sectionId: '', active: true }); setEditingCommittee(null); setShowCommitteeForm(false); setCommitteeError(null) }

  async function handleSectionSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSavingSection(true); setSectionError(null)
    try {
      const res = await fetch(editingSection ? `/api/sections/${editingSection.id}` : '/api/sections', {
        method: editingSection ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sectionForm),
      })
      if (res.ok) { mutate(); resetSectionForm() }
      else { const d = await res.json(); setSectionError(d.error || 'Failed to save section') }
    } catch { setSectionError('Failed to save section') }
    finally { setSavingSection(false) }
  }

  async function handleCommitteeSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSavingCommittee(true); setCommitteeError(null)
    try {
      const res = await fetch(editingCommittee ? `/api/committees/${editingCommittee.id}` : '/api/committees', {
        method: editingCommittee ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(committeeForm),
      })
      if (res.ok) { mutate(); resetCommitteeForm() }
      else { const d = await res.json(); setCommitteeError(d.error || 'Failed to save committee') }
    } catch { setCommitteeError('Failed to save committee') }
    finally { setSavingCommittee(false) }
  }

  async function handleDeleteSection(section: Section) {
    const res = await fetch(`/api/sections/${section.id}`, { method: 'DELETE' })
    if (res.ok) mutate()
    else { const d = await res.json(); throw new Error(d.error || 'Failed to delete') }
  }

  if (error) return <div className="text-sm text-red-600">Failed to load sections.</div>
  if (!sections) return <div className="text-sm text-gray-500">Loading…</div>

  return (
    <div className="space-y-4">
      {/* Actions */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">Organization</h2>
          <p className="text-sm text-gray-500">Sections and committees for student pricing</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setShowSectionForm(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm border border-gray-300 text-gray-700 rounded hover:bg-gray-50"
          >
            <Plus size={14} /> Section
          </button>
          <button
            onClick={() => setShowCommitteeForm(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm bg-blue-600 text-white rounded hover:bg-blue-700"
          >
            <Plus size={14} /> Committee
          </button>
        </div>
      </div>

      {/* Sections list */}
      <div className="space-y-3">
        {sections.map(section => (
          <div key={section.id} className="bg-white border border-gray-200 rounded-md">
            {/* Section header */}
            <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-sm font-semibold text-gray-900">{section.name}</span>
                {!section.active && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-500">Inactive</span>
                )}
                <span className="flex items-center gap-1 text-xs text-gray-400">
                  <Users size={11} /> {section._count.customers}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => { setSectionForm({ name: section.name, description: section.description || '', active: section.active }); setSectionError(null); setEditingSection(section); setShowSectionForm(true) }}
                  className="p-1 text-gray-400 hover:text-blue-600 rounded"
                >
                  <Edit2 size={14} />
                </button>
                <ConfirmButton
                  onConfirm={() => handleDeleteSection(section)}
                  confirmText={`Delete section "${section.name}"? This will also delete all its committees.`}
                >
                  <span className="p-1 text-gray-400 hover:text-red-600 rounded cursor-pointer block">
                    <Trash2 size={14} />
                  </span>
                </ConfirmButton>
              </div>
            </div>

            {/* Committees */}
            {section.committees.length > 0 ? (
              <div className="divide-y divide-gray-100">
                {section.committees.map(committee => (
                  <div key={committee.id} className="px-4 py-2.5 flex items-center justify-between hover:bg-gray-50">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="text-sm text-gray-900">{committee.name}</span>
                      {!committee.active && (
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-500">Inactive</span>
                      )}
                      {committee.email && (
                        <span className="flex items-center gap-1 text-xs text-gray-400">
                          <Mail size={11} /> {committee.email}
                        </span>
                      )}
                      {committee._count && (
                        <span className="text-xs text-gray-400">{committee._count.customers} members</span>
                      )}
                    </div>
                    <button
                      onClick={() => { setCommitteeForm({ name: committee.name, description: committee.description || '', email: committee.email || '', sectionId: committee.sectionId, active: committee.active }); setCommitteeError(null); setEditingCommittee(committee); setShowCommitteeForm(true) }}
                      className="p-1 text-gray-400 hover:text-blue-600 rounded shrink-0"
                    >
                      <Edit2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="px-4 py-3 text-xs text-gray-400">No committees yet.</div>
            )}
          </div>
        ))}

        {sections.length === 0 && (
          <div className="text-center py-10 text-sm text-gray-400">
            No sections yet. Click "Section" to create one.
          </div>
        )}
      </div>

      {/* Section modal */}
      {showSectionForm && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-gray-200 rounded-md shadow-md w-full max-w-md flex flex-col">
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
              <h2 className="text-sm font-semibold text-gray-900">{editingSection ? 'Edit section' : 'New section'}</h2>
              <button onClick={resetSectionForm} className="text-gray-400 hover:text-gray-600"><X size={15} /></button>
            </div>
            <form onSubmit={handleSectionSubmit}>
              <div className="p-4 space-y-3">
                {sectionError && <div className="p-3 bg-red-50 border border-red-200 rounded text-sm text-red-700">{sectionError}</div>}
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-gray-600 uppercase tracking-wide">Name</label>
                  <input type="text" required value={sectionForm.name} onChange={e => setSectionForm({ ...sectionForm, name: e.target.value })}
                    className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500" />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-gray-600 uppercase tracking-wide">Description</label>
                  <textarea rows={3} value={sectionForm.description} onChange={e => setSectionForm({ ...sectionForm, description: e.target.value })}
                    className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500" />
                </div>
                <label className="flex items-center gap-2 text-sm text-gray-700">
                  <input type="checkbox" checked={sectionForm.active} onChange={e => setSectionForm({ ...sectionForm, active: e.target.checked })} />
                  Active
                </label>
              </div>
              <div className="flex justify-end gap-2 px-4 py-3 border-t border-gray-200 bg-gray-50">
                <button type="button" onClick={resetSectionForm} disabled={savingSection}
                  className="inline-flex items-center px-3 py-1.5 text-sm border border-gray-300 text-gray-700 rounded hover:bg-gray-50 disabled:opacity-50">Cancel</button>
                <button type="submit" disabled={savingSection}
                  className="inline-flex items-center px-3 py-1.5 text-sm bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50">
                  {savingSection ? 'Saving…' : editingSection ? 'Update' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Committee modal */}
      {showCommitteeForm && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-gray-200 rounded-md shadow-md w-full max-w-md flex flex-col">
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
              <h2 className="text-sm font-semibold text-gray-900">{editingCommittee ? 'Edit committee' : 'New committee'}</h2>
              <button onClick={resetCommitteeForm} className="text-gray-400 hover:text-gray-600"><X size={15} /></button>
            </div>
            <form onSubmit={handleCommitteeSubmit}>
              <div className="p-4 space-y-3">
                {committeeError && <div className="p-3 bg-red-50 border border-red-200 rounded text-sm text-red-700">{committeeError}</div>}
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-gray-600 uppercase tracking-wide">Section</label>
                  <select required value={committeeForm.sectionId} onChange={e => setCommitteeForm({ ...committeeForm, sectionId: e.target.value })}
                    className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500">
                    <option value="">Select a section</option>
                    {sections?.filter(s => s.active).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-gray-600 uppercase tracking-wide">Name</label>
                  <input type="text" required value={committeeForm.name} onChange={e => setCommitteeForm({ ...committeeForm, name: e.target.value })}
                    className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500" />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-gray-600 uppercase tracking-wide">Email (for auto-assignment)</label>
                  <input type="email" value={committeeForm.email} onChange={e => setCommitteeForm({ ...committeeForm, email: e.target.value })}
                    placeholder="committee@example.com"
                    className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500" />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-gray-600 uppercase tracking-wide">Description</label>
                  <textarea rows={2} value={committeeForm.description} onChange={e => setCommitteeForm({ ...committeeForm, description: e.target.value })}
                    className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500" />
                </div>
                <label className="flex items-center gap-2 text-sm text-gray-700">
                  <input type="checkbox" checked={committeeForm.active} onChange={e => setCommitteeForm({ ...committeeForm, active: e.target.checked })} />
                  Active
                </label>
              </div>
              <div className="flex justify-end gap-2 px-4 py-3 border-t border-gray-200 bg-gray-50">
                <button type="button" onClick={resetCommitteeForm} disabled={savingCommittee}
                  className="inline-flex items-center px-3 py-1.5 text-sm border border-gray-300 text-gray-700 rounded hover:bg-gray-50 disabled:opacity-50">Cancel</button>
                <button type="submit" disabled={savingCommittee}
                  className="inline-flex items-center px-3 py-1.5 text-sm bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50">
                  {savingCommittee ? 'Saving…' : editingCommittee ? 'Update' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
