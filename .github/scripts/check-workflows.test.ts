import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, test } from 'node:test';

import { MAX_RUN_LINES, findRunBlocks, findViolations, main, usesGithubScript } from './check-workflows.ts';
import { captureOutput } from './lib/fakes.ts';

const YAML = `jobs:
  a:
    steps:
      - name: "one"
        run: echo hi
      - name: "block"
        run: |
          echo 1

          echo 2
          echo 3
          echo 4
      - run: node x.ts
      - name: "folded"
        run: >-
          long
          command
      - name: "after"
        uses: actions/checkout@v7
`;

describe( 'findRunBlocks', () => {
	test( 'counts the lines of plain and block run values', () => {
		const blocks = findRunBlocks( 'w.yml', YAML );
		assert.deepEqual(
			blocks.map( ( b ) => [ b.line, b.lines, b.first ] ),
			[
				[ 5, 1, 'echo hi' ],
				[ 7, 4, 'echo 1' ],
				[ 13, 1, 'node x.ts' ],
				[ 15, 2, 'long' ],
			]
		);
	} );

	test( 'finds nothing in a workflow without run steps', () => {
		assert.deepEqual( findRunBlocks( 'w.yml', 'jobs:\n  a:\n    uses: ./x.yml\n' ), [] );
	} );
} );

describe( 'usesGithubScript', () => {
	test( 'detects the action in either quoting style and ignores other uses', () => {
		assert.equal( usesGithubScript( '- uses: actions/github-script@v9' ), true );
		assert.equal( usesGithubScript( '        uses: "actions/github-script@v9"' ), true );
		assert.equal( usesGithubScript( '- uses: actions/checkout@v7\n# actions/github-script is gone' ), false );
	} );
} );

describe( 'findViolations', () => {
	test( 'flags only run blocks over the limit', () => {
		assert.deepEqual( findViolations( [ [ 'w.yml', YAML ] ] ), [ `w.yml:7: run block has 4 lines (max ${ MAX_RUN_LINES }); move it into .github/scripts/` ] );
		assert.deepEqual( findViolations( [ [ 'w.yml', YAML ] ], 4 ), [] );
	} );

	test( 'flags github-script', () => {
		assert.match( findViolations( [ [ 'w.yml', '- uses: actions/github-script@v9' ] ] )[ 0 ] ?? '', /uses actions\/github-script/ );
	} );
} );

describe( 'main', () => {
	const dir = fs.mkdtempSync( path.join( os.tmpdir(), 'wf-' ) );
	fs.writeFileSync( path.join( dir, 'a.yml' ), 'jobs:\n  a:\n    steps:\n      - run: echo hi\n' );
	fs.writeFileSync( path.join( dir, 'notes.txt' ), 'ignored' );

	test( 'passes for thin workflows and prints the inventory on request', () => {
		const output = captureOutput();
		assert.equal( main( { argv: [ '--inventory' ], env: { WORKFLOWS_DIR: dir }, output } ), 0 );
		assert.deepEqual( output.stdout, [ 'a.yml:4\t1 line\techo hi' ] );
	} );

	test( 'fails with an annotation for an offender', () => {
		const bad = fs.mkdtempSync( path.join( os.tmpdir(), 'wf-bad-' ) );
		fs.writeFileSync( path.join( bad, 'b.yaml' ), YAML );
		const output = captureOutput();
		assert.equal( main( { argv: [], env: { WORKFLOWS_DIR: bad }, output } ), 1 );
		assert.match( output.stderr[ 0 ] ?? '', /^::error::b\.yaml:7: run block has 4 lines/ );
		assert.deepEqual( output.stdout, [] );
	} );
} );
