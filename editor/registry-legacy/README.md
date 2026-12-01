# Legacy registry build (frozen)

A snapshot of the registry as it was built on 2026-12-01, before the editor switched to the
project's own `components/ui`. Every item here ships its own Radix primitives under
`components/editor/ui`, so it installs into Radix, Base UI and React Aria projects alike.

It is served at `/r/legacy/<item>.json`, and `blockcn.dev` sends `base-*` and `aria-*`
styles here until their native builds exist. Do not edit these files; delete the folder
once the Base UI and React Aria builds ship.
