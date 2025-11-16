'use client'

import { useState } from 'react'
import useSWR from 'swr'
import { Plus, Edit2, Trash2, Users, Mail } from 'lucide-react'

interface Section {
  id: string
  name: string
  description?: string
  active: boolean
  committees: Committee[]
  _count: {
    customers: number
    committees: number
  }
}

interface Committee {
  id: string
  name: string
  description?: string
  email?: string
  active: boolean
  sectionId: string
  section?: Section
  _count?: {
    customers: number
  }
}

interface SectionFormData {
  name: string
  description: string
  active: boolean
}

interface CommitteeFormData {
  name: string
  description: string
  email: string
  sectionId: string
  active: boolean
}

const fetcher = (url: string) => fetch(url).then(res => res.json())

export default function SectionsCommitteesClient() {
  const [showSectionForm, setShowSectionForm] = useState(false)
  const [showCommitteeForm, setShowCommitteeForm] = useState(false)
  const [editingSection, setEditingSection] = useState<Section | null>(null)
  const [editingCommittee, setEditingCommittee] = useState<Committee | null>(null)
  
  const [sectionForm, setSectionForm] = useState<SectionFormData>({
    name: '',
    description: '',
    active: true
  })
  
  const [committeeForm, setCommitteeForm] = useState<CommitteeFormData>({
    name: '',
    description: '',
    email: '',
    sectionId: '',
    active: true
  })

  const { data: sections, error, mutate } = useSWR<Section[]>('/api/sections', fetcher)

  const resetSectionForm = () => {
    setSectionForm({ name: '', description: '', active: true })
    setEditingSection(null)
    setShowSectionForm(false)
  }

  const resetCommitteeForm = () => {
    setCommitteeForm({ name: '', description: '', email: '', sectionId: '', active: true })
    setEditingCommittee(null)
    setShowCommitteeForm(false)
  }

  const handleSectionSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    try {
      const url = editingSection ? `/api/sections/${editingSection.id}` : '/api/sections'
      const method = editingSection ? 'PUT' : 'POST'
      
      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sectionForm)
      })

      if (response.ok) {
        mutate()
        resetSectionForm()
      } else {
        const error = await response.json()
        alert(error.error || 'Failed to save section')
      }
    } catch (error) {
      console.error('Error saving section:', error)
      alert('Failed to save section')
    }
  }

  const handleCommitteeSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    try {
      const url = editingCommittee ? `/api/committees/${editingCommittee.id}` : '/api/committees'
      const method = editingCommittee ? 'PUT' : 'POST'
      
      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(committeeForm)
      })

      if (response.ok) {
        mutate()
        resetCommitteeForm()
      } else {
        const error = await response.json()
        alert(error.error || 'Failed to save committee')
      }
    } catch (error) {
      console.error('Error saving committee:', error)
      alert('Failed to save committee')
    }
  }

  const handleEditSection = (section: Section) => {
    setSectionForm({
      name: section.name,
      description: section.description || '',
      active: section.active
    })
    setEditingSection(section)
    setShowSectionForm(true)
  }

  const handleEditCommittee = (committee: Committee) => {
    setCommitteeForm({
      name: committee.name,
      description: committee.description || '',
      email: committee.email || '',
      sectionId: committee.sectionId,
      active: committee.active
    })
    setEditingCommittee(committee)
    setShowCommitteeForm(true)
  }

  const handleDeleteSection = async (section: Section) => {
    if (!confirm(`Are you sure you want to delete section "${section.name}"? This will also delete all committees in this section.`)) {
      return
    }

    try {
      const response = await fetch(`/api/sections/${section.id}`, {
        method: 'DELETE'
      })

      if (response.ok) {
        mutate()
      } else {
        const error = await response.json()
        alert(error.error || 'Failed to delete section')
      }
    } catch (error) {
      console.error('Error deleting section:', error)
      alert('Failed to delete section')
    }
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        Failed to load sections.
      </div>
    )
  }
  if (!sections) {
    return (
      <div className="rounded-2xl border border-gray-200 bg-white p-4 text-sm text-gray-500 shadow-sm">
        Loading organization data…
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-gray-900">Organization management</h2>
            <p className="text-sm text-gray-500">Sections drive automatic student assignments.</p>
          </div>
          <div className="ml-auto flex flex-wrap gap-2">
            <button
              onClick={() => setShowSectionForm(true)}
              className="inline-flex items-center rounded-full bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700"
            >
              <Plus className="mr-2 h-4 w-4" />
              New section
            </button>
            <button
              onClick={() => setShowCommitteeForm(true)}
              className="inline-flex items-center rounded-full border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 shadow-sm hover:border-gray-400"
            >
              <Plus className="mr-2 h-4 w-4" />
              New committee
            </button>
          </div>
        </div>
      </section>

      {/* Section Form Modal */}
      {showSectionForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 shadow-xl">
            <h2 className="text-lg font-semibold text-gray-900">
              {editingSection ? 'Edit section' : 'New section'}
            </h2>
            <form onSubmit={handleSectionSubmit} className="mt-4 space-y-4">
              <div>
                <label className="text-sm font-medium text-gray-700">Name</label>
                <input
                  type="text"
                  value={sectionForm.name}
                  onChange={(e) => setSectionForm({ ...sectionForm, name: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700">Description</label>
                <textarea
                  value={sectionForm.description}
                  onChange={(e) => setSectionForm({ ...sectionForm, description: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                  rows={3}
                />
              </div>
              <label className="flex items-center gap-2 text-sm text-gray-700">
                <input
                  type="checkbox"
                  checked={sectionForm.active}
                  onChange={(e) => setSectionForm({ ...sectionForm, active: e.target.checked })}
                  className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
                Active
              </label>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={resetSectionForm}
                  className="inline-flex items-center rounded-full border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:border-gray-400"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center rounded-full bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700"
                >
                  {editingSection ? 'Update section' : 'Create section'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Committee Form Modal */}
      {showCommitteeForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 shadow-xl">
            <h2 className="text-lg font-semibold text-gray-900">
              {editingCommittee ? 'Edit committee' : 'New committee'}
            </h2>
            <form onSubmit={handleCommitteeSubmit} className="mt-4 space-y-4">
              <div>
                <label className="text-sm font-medium text-gray-700">Section</label>
                <select
                  value={committeeForm.sectionId}
                  onChange={(e) => setCommitteeForm({ ...committeeForm, sectionId: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                  required
                >
                  <option value="">Select a section</option>
                  {sections.filter((s) => s.active).map((section) => (
                    <option key={section.id} value={section.id}>
                      {section.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700">Name</label>
                <input
                  type="text"
                  value={committeeForm.name}
                  onChange={(e) => setCommitteeForm({ ...committeeForm, name: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                  required
                />
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700">Email (for auto-assignment)</label>
                <input
                  type="email"
                  value={committeeForm.email}
                  onChange={(e) => setCommitteeForm({ ...committeeForm, email: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                  placeholder="committee@example.com"
                />
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700">Description</label>
                <textarea
                  value={committeeForm.description}
                  onChange={(e) => setCommitteeForm({ ...committeeForm, description: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                  rows={3}
                />
              </div>
              <label className="flex items-center gap-2 text-sm text-gray-700">
                <input
                  type="checkbox"
                  checked={committeeForm.active}
                  onChange={(e) => setCommitteeForm({ ...committeeForm, active: e.target.checked })}
                  className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
                Active
              </label>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={resetCommitteeForm}
                  className="inline-flex items-center rounded-full border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:border-gray-400"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center rounded-full bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700"
                >
                  {editingCommittee ? 'Update committee' : 'Create committee'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Sections List */}
      <div className="space-y-4">
        {sections.map((section) => (
          <article key={section.id} className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-start gap-3">
              <div className="flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-lg font-semibold text-gray-900">{section.name}</h3>
                  {!section.active && (
                    <span className="rounded-full border border-gray-200 px-2 py-0.5 text-xs text-gray-600">
                      Inactive
                    </span>
                  )}
                </div>
                {section.description && (
                  <p className="text-sm text-gray-600">{section.description}</p>
                )}
                <div className="flex flex-wrap gap-4 text-xs text-gray-500">
                  <span className="inline-flex items-center gap-1">
                    <Users className="h-4 w-4 text-gray-400" />
                    {section._count.customers} customers
                  </span>
                  <span>{section._count.committees} committees</span>
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => handleEditSection(section)}
                  className="inline-flex items-center rounded-full border border-gray-200 px-3 py-1 text-xs font-medium text-gray-700 hover:border-gray-300"
                >
                  <Edit2 className="mr-1 h-3.5 w-3.5" />
                  Edit
                </button>
                <button
                  onClick={() => handleDeleteSection(section)}
                  className="inline-flex items-center rounded-full border border-red-200 px-3 py-1 text-xs font-medium text-red-600 hover:border-red-300"
                >
                  <Trash2 className="mr-1 h-3.5 w-3.5" />
                  Remove
                </button>
              </div>
            </div>

            {section.committees.length > 0 && (
              <div className="mt-4 space-y-2">
                <h4 className="text-sm font-semibold text-gray-700">Committees</h4>
                <div className="space-y-2">
                  {section.committees.map((committee) => (
                    <div
                      key={committee.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-100 bg-gray-50 px-3 py-2"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium text-gray-900">{committee.name}</span>
                          {!committee.active && (
                            <span className="rounded-full border border-gray-200 px-2 py-0.5 text-[10px] text-gray-600">
                              Inactive
                            </span>
                          )}
                          {committee.email && (
                            <span className="inline-flex items-center gap-1 text-[11px] text-blue-600">
                              <Mail className="h-3 w-3" />
                              {committee.email}
                            </span>
                          )}
                        </div>
                        {committee.description && (
                          <p className="text-xs text-gray-500">{committee.description}</p>
                        )}
                        {committee._count && (
                          <p className="text-[11px] text-gray-500">
                            {committee._count.customers} customers
                          </p>
                        )}
                      </div>
                      <button
                        onClick={() => handleEditCommittee(committee)}
                        className="inline-flex items-center rounded-full border border-gray-200 px-3 py-1 text-xs font-medium text-gray-700 hover:border-gray-300"
                      >
                        <Edit2 className="mr-1 h-3 w-3" />
                        Edit
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </article>
        ))}
      </div>

      {sections.length === 0 && (
        <div className="rounded-2xl border border-dashed border-gray-300 bg-gray-50 p-8 text-center text-sm text-gray-500">
          No sections created yet. Start by adding one above.
        </div>
      )}
    </div>
  )
}
