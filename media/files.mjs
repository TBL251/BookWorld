import { createReadStream } from 'node:fs'
import { mkdir, rename, stat, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'

/**
 * Where the files are. Today a folder; another store, such as R2, needs the same three functions and no other address.
 * A path is made of names that the server has checked, with `/` between them.
 */
export const diskFiles = (folder) => ({
  /** In bytes, or null when there is no such file. */
  async size(path) {
    try {
      const found = await stat(join(folder, path))
      return found.isFile() ? found.size : null
    } catch (error) {
      if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return null
      throw error
    }
  },
  /** `range` has the first and the last byte, both included. */
  read: (path, range) => createReadStream(join(folder, path), range),
  /** The file appears only once it is whole. */
  async write(path, bytes) {
    const target = join(folder, path)
    await mkdir(dirname(target), { recursive: true })
    await writeFile(`${target}.tmp`, bytes)
    await rename(`${target}.tmp`, target)
  },
})
