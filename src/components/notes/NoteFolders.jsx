import NoteFolderCard from "@/components/notes/NoteFolderCard";

const VARIANTS = ["folder-espresso", "folder-coral", "folder-gold", "folder-plum", "folder-charcoal"];

// Saved notes as a stack of overlapping folder cards.
export default function NoteFolders({ notes, onOpen, onEdit, onDelete }) {
  return (
    <div className="folder-stack">
      {notes.map((note, index) => (
        <NoteFolderCard
          key={note.id}
          note={note}
          variant={VARIANTS[index % VARIANTS.length]}
          onOpen={onOpen}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ))}
    </div>
  );
}