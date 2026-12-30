// Copyright 2020-2021 Cristian Greco
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

import {jest} from '@jest/globals';

import nock from 'nock';
import * as path from 'path';
import {fileURLToPath} from 'url';

import {coreMock} from './mocks/core';

import type {Releases} from '../src/releases';

jest.unstable_mockModule('@actions/core', coreMock);

const {Releases} = await import('../src/releases');

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const BIN_SUM = 'a'.repeat(64);
const ALL_SUM = 'b'.repeat(64);
const WRAPPER_SUM = 'c'.repeat(64);

let releases: Releases;

beforeEach(() => {
  nock.disableNetConnect();
  releases = new Releases();
});

afterEach(() => {
  nock.cleanAll();
  nock.enableNetConnect();
});

describe('fetchReleaseInformation', () => {
  it('fetches current release information for stable channel', async () => {
    const nockScope = nock('https://services.gradle.org')
      .get('/versions/current')
      .replyWithFile(200, `${__dirname}/fixtures/current.ok.json`, {
        'Content-Type': 'application/json'
      })
      .get('/distributions/gradle-6.6.1-bin.zip.sha256')
      .reply(200, BIN_SUM, {
        'Content-Type': 'application/octet-stream'
      })
      .get('/distributions/gradle-6.6.1-all.zip.sha256')
      .reply(200, ALL_SUM, {
        'Content-Type': 'application/octet-stream'
      })
      .get('/distributions/gradle-6.6.1-wrapper.jar.sha256')
      .reply(200, WRAPPER_SUM, {
        'Content-Type': 'application/octet-stream'
      });

    const current = await releases.fetchReleaseInformation('stable');

    expect(current.version).toEqual('6.6.1');
    expect(current.binChecksum).toEqual(BIN_SUM);
    expect(current.allChecksum).toEqual(ALL_SUM);
    expect(current.wrapperChecksum).toEqual(WRAPPER_SUM);

    nockScope.done();
  });

  it('fetches release-candidate release information for release-candidate channel', async () => {
    const nockScope = nock('https://services.gradle.org')
      .get('/versions/release-candidate')
      .replyWithFile(200, `${__dirname}/fixtures/release-candidate.ok.json`, {
        'Content-Type': 'application/json'
      })
      .get('/distributions/gradle-7.0-rc-2-bin.zip.sha256')
      .reply(200, BIN_SUM, {
        'Content-Type': 'application/octet-stream'
      })
      .get('/distributions/gradle-7.0-rc-2-all.zip.sha256')
      .reply(200, ALL_SUM, {
        'Content-Type': 'application/octet-stream'
      })
      .get('/distributions/gradle-7.0-rc-2-wrapper.jar.sha256')
      .reply(200, WRAPPER_SUM, {
        'Content-Type': 'application/octet-stream'
      });

    const current = await releases.fetchReleaseInformation('release-candidate');

    expect(current.version).toEqual('7.0-rc-2');
    expect(current.binChecksum).toEqual(BIN_SUM);
    expect(current.allChecksum).toEqual(ALL_SUM);
    expect(current.wrapperChecksum).toEqual(WRAPPER_SUM);

    nockScope.done();
  });

  it('falls back to current release when release-candidate endpoint returns empty object', async () => {
    const nockScope = nock('https://services.gradle.org')
      .get('/versions/release-candidate')
      .reply(
        200,
        {},
        {
          'Content-Type': 'application/json'
        }
      )
      .get('/versions/current')
      .replyWithFile(200, `${__dirname}/fixtures/current.ok.json`, {
        'Content-Type': 'application/json'
      })
      .get('/distributions/gradle-6.6.1-bin.zip.sha256')
      .reply(200, BIN_SUM, {
        'Content-Type': 'application/octet-stream'
      })
      .get('/distributions/gradle-6.6.1-all.zip.sha256')
      .reply(200, ALL_SUM, {
        'Content-Type': 'application/octet-stream'
      })
      .get('/distributions/gradle-6.6.1-wrapper.jar.sha256')
      .reply(200, WRAPPER_SUM, {
        'Content-Type': 'application/octet-stream'
      });

    const current = await releases.fetchReleaseInformation('release-candidate');

    expect(current.version).toEqual('6.6.1');
    expect(current.binChecksum).toEqual(BIN_SUM);
    expect(current.allChecksum).toEqual(ALL_SUM);
    expect(current.wrapperChecksum).toEqual(WRAPPER_SUM);

    nockScope.done();
  });

  it('throws error if remote server is unavailable', async () => {
    const nockScope = nock('https://services.gradle.org')
      .get('/versions/current')
      .reply(500);

    await expect(releases.fetchReleaseInformation('stable')).rejects.toThrow();

    nockScope.done();
  });

  it('throws error if remote endpoint is not found', async () => {
    const nockScope = nock('https://services.gradle.org')
      .get('/versions/current')
      .reply(404);

    await expect(releases.fetchReleaseInformation('stable')).rejects.toThrow();

    nockScope.done();
  });

  it('throws error if any of the checksum endpoints is not available', async () => {
    const nockScope = nock('https://services.gradle.org')
      .get('/versions/current')
      .replyWithFile(200, `${__dirname}/fixtures/current.ok.json`, {
        'Content-Type': 'application/json'
      })
      .get('/distributions/gradle-6.6.1-bin.zip.sha256')
      .reply(200, BIN_SUM, {
        'Content-Type': 'application/octet-stream'
      })
      .get('/distributions/gradle-6.6.1-all.zip.sha256')
      .reply(404);

    await expect(releases.fetchReleaseInformation('stable')).rejects.toThrow();

    nockScope.done();
  });

  it('throws error if a checksum is not a valid SHA-256 value', async () => {
    const nockScope = nock('https://services.gradle.org')
      .get('/versions/current')
      .replyWithFile(200, `${__dirname}/fixtures/current.ok.json`, {
        'Content-Type': 'application/json'
      })
      .get('/distributions/gradle-6.6.1-bin.zip.sha256')
      .reply(200, '<html>not a checksum</html>');

    await expect(releases.fetchReleaseInformation('stable')).rejects.toThrow(
      'Invalid SHA-256 checksum'
    );

    nockScope.done();
  });

  it('throws error if a checksum endpoint returns an error status with a valid-looking body', async () => {
    const nockScope = nock('https://services.gradle.org')
      .get('/versions/current')
      .replyWithFile(200, `${__dirname}/fixtures/current.ok.json`, {
        'Content-Type': 'application/json'
      })
      .get('/distributions/gradle-6.6.1-bin.zip.sha256')
      .reply(404, BIN_SUM);

    await expect(releases.fetchReleaseInformation('stable')).rejects.toThrow(
      'HTTP 404'
    );

    nockScope.done();
  });

  it('throws error if the release version is not well formed', async () => {
    const nockScope = nock('https://services.gradle.org')
      .get('/versions/current')
      .reply(200, {
        version: '1.0; rm -rf /',
        checksumUrl:
          'https://services.gradle.org/distributions/gradle-1.0-bin.zip.sha256',
        wrapperChecksumUrl:
          'https://services.gradle.org/distributions/gradle-1.0-wrapper.jar.sha256'
      });

    await expect(releases.fetchReleaseInformation('stable')).rejects.toThrow(
      'Unexpected Gradle version'
    );

    nockScope.done();
  });

  it('throws error if a checksum URL points to an untrusted host', async () => {
    const nockScope = nock('https://services.gradle.org')
      .get('/versions/current')
      .reply(200, {
        version: '6.6.1',
        checksumUrl: 'https://evil.example.com/gradle-6.6.1-bin.zip.sha256',
        wrapperChecksumUrl:
          'https://services.gradle.org/distributions/gradle-6.6.1-wrapper.jar.sha256'
      });

    await expect(releases.fetchReleaseInformation('stable')).rejects.toThrow(
      'Untrusted checksum URL'
    );

    nockScope.done();
  });

  it('throws error if a checksum URL does not use https', async () => {
    const nockScope = nock('https://services.gradle.org')
      .get('/versions/current')
      .reply(200, {
        version: '6.6.1',
        checksumUrl:
          'http://services.gradle.org/distributions/gradle-6.6.1-bin.zip.sha256',
        wrapperChecksumUrl:
          'https://services.gradle.org/distributions/gradle-6.6.1-wrapper.jar.sha256'
      });

    await expect(releases.fetchReleaseInformation('stable')).rejects.toThrow(
      'Untrusted checksum URL'
    );

    nockScope.done();
  });
});
