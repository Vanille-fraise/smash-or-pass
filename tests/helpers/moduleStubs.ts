import Module from 'node:module';

type ModuleLoader = (request: string, parent: NodeModule, isMain: boolean) => unknown;
const internals = Module as unknown as { _load: ModuleLoader };

export function withModuleStubs<T>(resolve: (request: string) => unknown, load: () => T): T {
    const originalLoad = internals._load;
    internals._load = (request, parent, isMain) => resolve(request) ?? originalLoad(request, parent, isMain);
    try {
        return load();
    } finally {
        internals._load = originalLoad;
    }
}
