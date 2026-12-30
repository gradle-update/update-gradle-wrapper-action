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

import * as core from '@actions/core';

import {HttpClient} from '@actions/http-client';
import type {TypedResponse} from '@actions/http-client/lib/interfaces';

const ALLOWED_CHECKSUM_HOSTS = ['services.gradle.org', 'downloads.gradle.org'];
// Deliberately strict allowlist for the version reported by the release API.
// The value ends up in the branch name, git refspec, Gradle arguments and PR
// text, so anything unexpected (whitespace, slashes, a leading dash that could
// be read as an option) is rejected up front. Accepted shapes are e.g. 8.5,
// 8.5.1, 7.0-rc-2, 8.0-milestone-1. The trade-off is that a future change in
// Gradle's versioning scheme (or a snapshot-style version containing `+`)
// makes the action fail until this pattern is updated: failing loudly is
// preferred over letting unvetted data through.
const VERSION_PATTERN = /^\d+(\.\d+){1,2}(-[0-9A-Za-z]+)*$/;
const SHA256_PATTERN = /^[a-f0-9]{64}$/i;

export interface Release {
  version: string;
  allChecksum: string;
  binChecksum: string;
  wrapperChecksum: string;
}

interface ReleaseData {
  version: string;
  buildTime: string;
  current: boolean;
  snapshot: boolean;
  nightly: boolean;
  releaseNightly: boolean;
  activeRc: boolean;
  rcFor: string;
  milestoneFor: string;
  broken: boolean;
  downloadUrl: string;
  checksumUrl: string;
  wrapperChecksumUrl: string;
}

export class Releases {
  private client = new HttpClient('Update Gradle Wrapper Action');

  async fetchReleaseInformation(releaseChannel: string): Promise<Release> {
    const requestUrl =
      releaseChannel === 'release-candidate'
        ? 'https://services.gradle.org/versions/release-candidate'
        : 'https://services.gradle.org/versions/current';

    const response = await this.client.getJson<ReleaseData>(
      // TODO: with 404 result is null, 500 throws
      requestUrl
    );
    core.debug(`statusCode: ${response.statusCode}`);

    if (
      releaseChannel === 'release-candidate' &&
      response.result &&
      Object.keys(response.result).length === 0
    ) {
      core.debug(
        'No active release candidate found, falling back to stable channel'
      );
      return await this.fetchReleaseInformation('stable');
    }

    return await this.mapResponse(response);
  }

  private async mapResponse(response: TypedResponse<ReleaseData>) {
    const data = response.result;

    if (data) {
      core.debug(`current?: ${data.current}`);

      const version = data.version;
      core.debug(`version ${version}`);

      if (typeof version !== 'string' || !VERSION_PATTERN.test(version)) {
        throw new Error(`Unexpected Gradle version: ${String(version)}`);
      }

      core.debug(`checksumUrl: ${data.checksumUrl}`);
      const distBinChecksum = await this.fetch(data.checksumUrl);
      core.debug(`distBinChecksum ${distBinChecksum}`);

      const distAllChecksumUrl = data.checksumUrl.replace(
        '-bin.zip',
        '-all.zip'
      );
      core.debug(`computed distAllChecksumUrl: ${distAllChecksumUrl}`);
      const distAllChecksum = await this.fetch(distAllChecksumUrl);
      core.debug(`computed distAllChecksum ${distAllChecksum}`);

      core.debug(`wrapperChecksumUrl: ${data.wrapperChecksumUrl}`);
      const wrapperChecksum = await this.fetch(data.wrapperChecksumUrl);
      core.debug(`wrapperChecksum ${wrapperChecksum}`);

      return {
        version,
        allChecksum: distAllChecksum,
        binChecksum: distBinChecksum,
        wrapperChecksum
      };
    }

    throw new Error('Unable to fetch release data');
  }

  private async fetch(url: string): Promise<string> {
    this.assertTrustedUrl(url);

    const response = await this.client.get(url);
    const statusCode = response.message.statusCode ?? 0;
    core.debug(`statusCode: ${statusCode}`);

    const body = (await response.readBody()).trim();
    core.debug(`body: ${body}`);

    if (statusCode < 200 || statusCode >= 300) {
      throw new Error(
        `Unable to fetch checksum from ${url}: HTTP ${statusCode}`
      );
    }

    if (!SHA256_PATTERN.test(body)) {
      throw new Error(`Invalid SHA-256 checksum received from ${url}`);
    }

    return body;
  }

  private assertTrustedUrl(url: string) {
    const parsed = URL.canParse(url) ? new URL(url) : undefined;

    if (
      !parsed ||
      parsed.protocol !== 'https:' ||
      !ALLOWED_CHECKSUM_HOSTS.includes(parsed.hostname)
    ) {
      throw new Error(`Untrusted checksum URL: ${url}`);
    }
  }
}
