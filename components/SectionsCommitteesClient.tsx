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

  if (error) return <div className="text-red-600">Failed to load sections</div>
  if (!sections) return <div>Loading...</div>

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-xl font-bold">Organization Management</h2>
          <p className="text-gray-600 text-sm">Create and manage student union sections and committees</p>
        </div>
        <div className="flex items-center space-x-3">
          <button
            onClick={() => setShowSectionForm(true)}
            className="bg-blue-500 text-white px-4 py-2 rounded-md hover:bg-blue-600 inline-flex items-center space-x-2"
          >
            <Plus className="h-4 w-4" />
            <span>New Section</span>
          </button>
          <button
            onClick={() => setShowCommitteeForm(true)}
            className="bg-green-500 text-white px-4 py-2 rounded-md hover:bg-green-600 inline-flex items-center space-x-2"
          >
            <Plus className="h-4 w-4" />
            <span>New Committee</span>
          </button>
        </div>
      </div>

      {/* Section Form Modal */}
      {showSectionForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg w-full max-w-md">
            <h2 className="text-lg font-semibold mb-4">
              {editingSection ? 'Edit Section' : 'New Section'}
            </h2>
            <form onSubmit={handleSectionSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Name</label>
                <input
                  type="text"
                  value={sectionForm.name}
                  onChange={(e) => setSectionForm({ ...sectionForm, name: e.target.value })}
                  className="w-full border rounded-md px-3 py-2"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Description</label>
                <textarea
                  value={sectionForm.description}
                  onChange={(e) => setSectionForm({ ...sectionForm, description: e.target.value })}
                  className="w-full border rounded-md px-3 py-2"
                  rows={3}
                />
              </div>
              <div className="flex items-center">
                <input
                  type="checkbox"
                  id="sectionActive"
                  checked={sectionForm.active}
                  onChange={(e) => setSectionForm({ ...sectionForm, active: e.target.checked })}
                  className="mr-2"
                />
                <label htmlFor="sectionActive" className="text-sm font-medium">Active</label>
              </div>
              <div className="flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={resetSectionForm}
                  className="px-4 py-2 border rounded-md hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-500 text-white rounded-md hover:bg-blue-600"
                >
                  {editingSection ? 'Update' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Committee Form Modal */}
      {showCommitteeForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-lg w-full max-w-md">
            <h2 className="text-lg font-semibold mb-4">
              {editingCommittee ? 'Edit Committee' : 'New Committee'}
            </h2>
            <form onSubmit={handleCommitteeSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Section</label>
                <select
                  value={committeeForm.sectionId}
                  onChange={(e) => setCommitteeForm({ ...committeeForm, sectionId: e.target.value })}
                  className="w-full border rounded-md px-3 py-2"
                  required
                >
                  <option value="">Select a section</option>
                  {sections?.filter(s => s.active).map(section => (
                    <option key={section.id} value={section.id}>
                      {section.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Name</label>
                <input
                  type="text"
                  value={committeeForm.name}
                  onChange={(e) => setCommitteeForm({ ...committeeForm, name: e.target.value })}
                  className="w-full border rounded-md px-3 py-2"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Email (for auto-assignment)</label>
                <input
                  type="email"
                  value={committeeForm.email}
                  onChange={(e) => setCommitteeForm({ ...committeeForm, email: e.target.value })}
                  className="w-full border rounded-md px-3 py-2"
                  placeholder="committee@example.com"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Description</label>
                <textarea
                  value={committeeForm.description}
                  onChange={(e) => setCommitteeForm({ ...committeeForm, description: e.target.value })}
                  className="w-full border rounded-md px-3 py-2"
                  rows={3}
                />
              </div>
              <div className="flex items-center">
                <input
                  type="checkbox"
                  id="committeeActive"
                  checked={committeeForm.active}
                  onChange={(e) => setCommitteeForm({ ...committeeForm, active: e.target.checked })}
                  className="mr-2"
                />
                <label htmlFor="committeeActive" className="text-sm font-medium">Active</label>
              </div>
              <div className="flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={resetCommitteeForm}
                  className="px-4 py-2 border rounded-md hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-green-500 text-white rounded-md hover:bg-green-600"
                >
                  {editingCommittee ? 'Update' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Sections List */}
      <div className="space-y-4">
        {sections.map(section => (
          <div key={section.id} className="border rounded-lg p-4">
            <div className="flex justify-between items-start mb-3">
              <div>
                <h3 className="text-lg font-semibold flex items-center space-x-2">
                  <span>{section.name}</span>
                  {!section.active && (
                    <span className="text-xs bg-gray-200 text-gray-600 px-2 py-1 rounded">Inactive</span>
                  )}
                </h3>
                {section.description && (
                  <p className="text-gray-600 text-sm mt-1">{section.description}</p>
                )}
                <div className="flex items-center space-x-4 text-sm text-gray-500 mt-2">
                  <span className="flex items-center space-x-1">
                    <Users className="h-4 w-4" />
                    <span>{section._count.customers} customers</span>
                  </span>
                  <span>{section._count.committees} committees</span>
                </div>
              </div>
              <div className="flex space-x-2">
                <button
                  onClick={() => handleEditSection(section)}
                  className="text-blue-600 hover:text-blue-800"
                >
                  <Edit2 className="h-4 w-4" />
                </button>
                <button
                  onClick={() => handleDeleteSection(section)}
                  className="text-red-600 hover:text-red-800"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Committees in this section */}
            {section.committees.length > 0 && (
              <div className="ml-4 space-y-2">
                <h4 className="font-medium text-sm text-gray-700">Committees:</h4>
                {section.committees.map(committee => (
                  <div key={committee.id} className="flex justify-between items-center bg-gray-50 rounded p-2">
                    <div>
                      <div className="flex items-center space-x-2">
                        <span className="font-medium">{committee.name}</span>
                        {!committee.active && (
                          <span className="text-xs bg-gray-200 text-gray-600 px-2 py-1 rounded">Inactive</span>
                        )}
                        {committee.email && (
                          <span className="flex items-center space-x-1 text-xs text-blue-600">
                            <Mail className="h-3 w-3" />
                            <span>{committee.email}</span>
                          </span>
                        )}
                      </div>
                      {committee.description && (
                        <p className="text-xs text-gray-600 mt-1">{committee.description}</p>
                      )}
                      {committee._count && (
                        <p className="text-xs text-gray-500">{committee._count.customers} customers</p>
                      )}
                    </div>
                    <div className="flex space-x-2">
                      <button
                        onClick={() => handleEditCommittee(committee)}
                        className="text-blue-600 hover:text-blue-800"
                      >
                        <Edit2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {sections.length === 0 && (
        <div className="text-center py-12 text-gray-500">
          <p>No sections created yet. Click "New Section" to get started.</p>
        </div>
      )}
    </div>
  )
}