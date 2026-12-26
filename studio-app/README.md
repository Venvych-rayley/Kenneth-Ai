# KENNETH AI STUDIO — application frontend

This folder contains the modern application foundation.

## Stack
- React for the component-based interface.
- TypeScript for typed domain models and application logic.
- Vite for development and production builds.
- CSS for responsive visual design.

## Run locally
```bash
cd studio-app
npm install
npm run dev
```

## Validate and build
```bash
npm run typecheck
npm run build
```

The current Character Studio and project workspace use browser local storage. They are a frontend prototype, not a secure multi-user cloud product. The API, database, media workers and model runtimes will be developed as separate services.

No paid API is required by this frontend.


## Independent KENNETH AI Core (prototype)

The navigation now includes a local laboratory with four original TypeScript modules:
- `src/core/math.ts`: a recursive-descent arithmetic parser.
- `src/core/neural.ts`: a small dense neural network trained with backpropagation (XOR demonstration).
- `src/core/language.ts`: a character n-gram text generator trained on user-provided text.
- `src/core/proceduralArt.ts`: procedural SVG artwork generation.

These are educational, local algorithms—not a foundation model and not yet equivalent to production generative AI. No inference API is called by these modules. Results are currently session-local; persistent training and media engines are future work.
