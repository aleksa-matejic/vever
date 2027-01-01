import next from 'eslint-config-next/core-web-vitals'
export default [
  ...next,
  { ignores: ['.next/**', 'src/migrations/**', 'src/payload-types.ts', '**/importMap.js'] },
]
