// Only the static file server is used from express.
declare module 'express' {
  const express: { static(folder: string): never }
  export default express
}
