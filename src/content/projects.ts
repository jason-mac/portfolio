// Project cards for the Projects and Compilers panels.

export interface Project {
  /** Card id: a sublabel in the 3D district scrolls to it. */
  id?: string;
  /** The landmark that stands for it in the city. */
  landmark: string;
  title: string;
  repo: string;
  blurb: string;
  tags: string[];
}

export const PROJECTS: Project[] = [
  {
    id: 'card-chat',
    landmark: 'the radio tower',
    title: 'Real-Time Chat App',
    repo: 'https://github.com/jason-mac/chat-app',
    blurb: 'WebSockets, JWT auth and Argon2 password hashing.',
    tags: ['Rust', 'Axum', 'Tokio', 'React', 'TypeScript', 'PostgreSQL'],
  },
  {
    id: 'card-lua',
    landmark: 'the stacked tower',
    title: 'Lua Bytecode Compiler & VM',
    repo: 'https://github.com/jason-mac/lua-vm',
    blurb:
      'A recursive-descent parser builds an AST, which becomes bytecode via the visitor pattern. The stack VM has closures, lexical scoping, call frames and native bindings.',
    tags: ['C++'],
  },
  {
    id: 'card-tron',
    landmark: 'the arena',
    title: 'Tron Light-Cycle Game',
    repo: 'https://github.com/jason-mac/tron',
    blurb:
      'A 2-player game on a RISC-V softcore, with a memory-mapped VGA framebuffer, timer interrupts with inline asm, and hardware KEY interrupts.',
    tags: ['C', 'RISC-V', 'FPGA'],
  },
];

export const COMPILER_PROJECTS: Project[] = [
  {
    landmark: 'the parser and its AST',
    title: 'Lua Bytecode Compiler & VM',
    repo: 'https://github.com/jason-mac/lua-vm',
    blurb:
      'A lexer, a recursive-descent parser that builds an AST, and a visitor that emits bytecode for a stack VM with closures, lexical scoping and call frames.',
    tags: ['C++', 'Lua'],
  },
];
