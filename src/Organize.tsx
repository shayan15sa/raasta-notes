import { useT } from './i18n'
import { folderPath } from './organization'
import { useState } from 'react'
import { X, Tag } from 'lucide-react'
import { FolderIcon } from './FolderIcon'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { Note } from './db'
import type { Folder as Group, OrganizationStore } from './organization'

const UNFILED = '__raasta_unfiled__'

export interface Props {
  folders: Group[]
  tags: string[]
  store: OrganizationStore
  run: (action: () => Promise<void>) => void
}

export function Metadata({ note, folders, tags, store, run }: Props & { note: Note }) {
  const t = useT()
  const [tag, setTag] = useState('')
  const currentFolder = note.folderId ? folders.find((f) => f.id === note.folderId) : undefined
  return (
    <div className="flex max-h-[18vh] flex-wrap items-center gap-1.5 overflow-auto text-xs text-muted-foreground">
      <FolderIcon icon={currentFolder?.icon} className="size-3.5 shrink-0" />
      <Select
        disabled={store.kind === 'file'}
        value={note.folderId || UNFILED}
        onValueChange={(value) => {
          run(async () => {
            await store.move(note.id, value === UNFILED ? '' : value)
          })
        }}
      >
        <SelectTrigger
          size="sm"
          aria-label={t('Move to folder')}
          className="me-2 h-7 w-auto max-w-[50%] min-w-0 gap-1 rounded-[5px] border-0 bg-transparent px-1.5 py-0.5 text-xs font-normal text-inherit shadow-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent align="start">
          <SelectItem value={UNFILED}>{t('Unfiled')}</SelectItem>
          {folders.map((f) => (
            <SelectItem value={f.id} key={f.id}>
              {folderPath(folders, f.id)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {note.tags?.map((value) => (
        <Button
          key={value}
          variant="secondary"
          size="sm"
          aria-label={t('Remove tag') + ' ' + value}
          onClick={() => run(() => store.tag(note.id, value, false))}
          className="h-auto min-w-0 gap-1.5 wrap-anywhere whitespace-normal rounded-[5px] border-0 bg-accent-soft p-1 text-xs font-normal text-primary shadow-none hover:bg-accent hover:text-foreground [&_svg]:size-3.5 [&_svg]:shrink-0"
        >
          #{value}
          <X />
        </Button>
      ))}
      <form
        className="flex max-w-full items-center gap-1.5"
        onSubmit={(e) => {
          e.preventDefault()
          if (tag.trim())
            run(async () => {
              await store.tag(note.id, tag, true)
              setTag('')
            })
        }}
      >
        <Tag className="size-3.5 shrink-0" />
        <Input
          list="known-tags"
          aria-label={t('Add tag')}
          placeholder={t('Add tag')}
          value={tag}
          onChange={(e) => setTag(e.target.value)}
          className="h-auto w-[110px] min-w-0 rounded-[5px] border-0 bg-transparent p-1 text-xs text-foreground shadow-none placeholder:text-muted-foreground focus-visible:ring-0"
        />
        {tag && (
          <Button
            type="submit"
            variant="secondary"
            size="sm"
            className="h-auto min-w-0 rounded-[5px] border-0 bg-accent-soft px-2 py-1 text-xs font-medium text-primary shadow-none hover:bg-accent hover:text-foreground"
          >
            {t('Add')}
          </Button>
        )}
        <datalist id="known-tags">
          {tags.map((t) => (
            <option key={t} value={t} />
          ))}
        </datalist>
      </form>
    </div>
  )
}
