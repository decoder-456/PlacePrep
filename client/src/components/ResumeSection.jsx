import { useState } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

const FIELD_TEMPLATES = {
  education: { institution: '', degree: '', field: '', startDate: '', endDate: '', cgpa: '', location: '' },
  experience: { company: '', title: '', startDate: '', endDate: '', location: '', description: '' },
  projects: { name: '', technologies: '', description: '', link: '', duration: '' },
  skills: { category: '', skills: '' },
  achievements: { title: '', date: '', description: '' },
  certifications: { name: '', issuer: '', date: '', credentialId: '' },
  custom: { label: '', value: '' },
};

const ItemEditor = ({ item, onUpdate, onDelete }) => {
  const fields = item.fields instanceof Map ? Object.fromEntries(item.fields) : item.fields || {};

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2 group relative">
      <button
        onClick={onDelete}
        className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity text-slate-500 hover:text-red-600 text-xs font-mono"
        aria-label="Delete item"
      >
        ✕
      </button>
      {Object.entries(fields).map(([key, val]) => (
        <div key={key} className="flex gap-2 items-start">
          <label className="text-[11px] font-mono text-slate-500 w-24 shrink-0 mt-2 capitalize">{key}</label>
          {key === 'description' ? (
            <textarea
              value={val}
              onChange={(e) => {
                const updated = { ...fields, [key]: e.target.value };
                onUpdate({ ...item, fields: updated });
              }}
              rows={2}
              className="input text-xs py-1.5 flex-1 resize-y min-h-[60px]"
              placeholder={`Enter ${key}...`}
            />
          ) : (
            <input
              type="text"
              value={val}
              onChange={(e) => {
                const updated = { ...fields, [key]: e.target.value };
                onUpdate({ ...item, fields: updated });
              }}
              className="input text-xs py-1.5 flex-1"
              placeholder={`Enter ${key}...`}
            />
          )}
        </div>
      ))}
    </div>
  );
};

const ResumeSection = ({ section, onUpdateSection, onDeleteSection }) => {
  const [isExpanded, setIsExpanded] = useState(true);
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: section._id || section.type,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    zIndex: isDragging ? 10 : 1,
  };

  const addItem = () => {
    const template = FIELD_TEMPLATES[section.type] || FIELD_TEMPLATES.custom;
    const newItem = { _id: Date.now().toString(), fields: { ...template } };
    onUpdateSection({ ...section, items: [...(section.items || []), newItem] });
  };

  const updateItem = (index, updated) => {
    const items = [...(section.items || [])];
    items[index] = updated;
    onUpdateSection({ ...section, items });
  };

  const deleteItem = (index) => {
    const items = (section.items || []).filter((_, i) => i !== index);
    onUpdateSection({ ...section, items });
  };

  return (
    <div ref={setNodeRef} style={style} className={`card overflow-hidden ${isDragging ? 'border-indigo-600/50 shadow-purple-sm' : ''}`}>
      {/* Section header */}
      <div className="flex items-center gap-2 px-4 py-3 border-b border-slate-200 bg-white">
        {/* Drag handle */}
        <button
          {...attributes}
          {...listeners}
          className="cursor-grab active:cursor-grabbing text-slate-500 hover:text-slate-900 transition-colors"
          aria-label="Drag to reorder"
        >
          ⠿
        </button>

        <div className="flex-1 flex items-center gap-2">
          <input
            type="text"
            value={section.title || ''}
            onChange={(e) => onUpdateSection({ ...section, title: e.target.value })}
            className="bg-transparent text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-600/50 rounded px-1 py-0.5 transition-all w-full max-w-[200px]"
          />
          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
            {section.type}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="btn-ghost text-xs py-1 px-2"
            aria-label={isExpanded ? "Collapse section" : "Expand section"}
          >
            {isExpanded ? '▲' : '▼'}
          </button>
          <button
            onClick={() => onDeleteSection(section._id || section.type)}
            className="text-slate-500 hover:text-red-600 transition-colors text-xs px-2"
            aria-label="Delete section"
          >
            ✕
          </button>
        </div>
      </div>

      {/* Section items */}
      {isExpanded && (
        <div className="p-4 space-y-3 bg-surface">
          {(section.items || []).map((item, i) => (
            <ItemEditor
              key={item._id || i}
              item={item}
              onUpdate={(updated) => updateItem(i, updated)}
              onDelete={() => deleteItem(i)}
            />
          ))}
          <button
            onClick={addItem}
            className="btn-ghost text-xs w-full justify-center py-2 border border-dashed border-slate-200 hover:border-indigo-400 hover:text-indigo-600"
          >
            + Add {section.type} entry
          </button>
        </div>
      )}
    </div>
  );
};

export default ResumeSection;
