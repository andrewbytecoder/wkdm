import type { editor as monacoEditor } from 'monaco-editor'

type MonacoApiModule = typeof import('monaco-editor/esm/vs/editor/editor.api.js')
type MonacoWorkerModule = typeof import('monaco-editor/esm/vs/editor/editor.worker?worker')

let monacoPromise: Promise<MonacoApiModule> | null = null

export async function configureVueMonaco(): Promise<MonacoApiModule> {
  if (!monacoPromise) {
    monacoPromise = Promise.all([
      import('monaco-editor/esm/vs/editor/editor.api.js'),
      import('monaco-editor/esm/vs/basic-languages/yaml/yaml.contribution.js'),
      import('monaco-editor/esm/vs/editor/editor.worker?worker'),
    ])
      .then(([monacoApi, , workerModule]) => {
        const MonacoWorker = (workerModule as MonacoWorkerModule).default
        const globalScope = globalThis as typeof globalThis & {
          MonacoEnvironment?: { getWorker: () => Worker }
        }
        globalScope.MonacoEnvironment = {
          getWorker() {
            return new MonacoWorker()
          },
        }
        return monacoApi as MonacoApiModule
      })
      .catch((e) => {
        monacoPromise = null
        throw e
      })
  }
  return monacoPromise
}

export type MonacoEditorInstance = monacoEditor.IStandaloneCodeEditor

