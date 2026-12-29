import { expect, it } from 'vitest';
import { readTimingSteps } from '../src/api/fn/_animation-timing.ts';
import { readLinearMotion } from '../src/internal/presentationml/motion/behavior.ts';
import { NS, parseXml } from '../src/internal/xml/index.ts';

/** @param group - Wrapper conditions. @param effect - Effect conditions. @returns A main-sequence step. */
function step(group: string, effect = '') {
  const xml = '<p:timing xmlns:p="' + NS.pml + '"><p:tnLst><p:par><p:cTn nodeType="tmRoot"><p:childTnLst>' +
    '<p:seq><p:cTn nodeType="mainSeq"><p:childTnLst><p:par><p:cTn><p:childTnLst>' +
    '<p:par><p:cTn><p:stCondLst>' + group + '</p:stCondLst><p:childTnLst>' +
    '<p:par><p:cTn id="5" nodeType="afterEffect" presetClass="entr" presetID="10" fill="hold" dur="300">' + effect +
    '<p:childTnLst><p:animEffect filter="fade"><p:cBhvr><p:cTn id="6" dur="300"/><p:tgtEl><p:spTgt spid="4"/></p:tgtEl>' +
    '</p:cBhvr></p:animEffect></p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par>' +
    '</p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:seq></p:childTnLst></p:cTn></p:par></p:tnLst></p:timing>';
  return readTimingSteps(parseXml(xml).root)[0]!.step;
}

it('keeps the parallel group clock separate from a missing child delay', () => {
  expect(step('<p:cond delay="1750"/>')).toMatchObject({groupOffsetMs:1750,delayMs:null,start:'afterPrevious'});
  expect(step('<p:cond delay="0"/>')).toMatchObject({groupOffsetMs:0});
});

it('never infers a numeric start from events, indefinite waits or ambiguous conditions', () => {
  for (const condition of ['<p:cond delay="indefinite"/>','<p:cond evt="onClick" delay="0"/>',
    '<p:cond delay="0"/><p:cond delay="100"/>','<p:cond delay="-1"/>']) {
    expect(step(condition)).not.toHaveProperty('groupOffsetMs');
    expect(step('<p:cond delay="500"/>','<p:stCondLst>'+condition+'</p:stCondLst>').delayMs).toBeNull();
  }
});

it('reads a complete imported line without widening the editable path grammar', () => {
  /** @param path - Producer data. @returns Read-only endpoints if unambiguous. */
  const line = (path: string) => readLinearMotion(parseXml(
    `<p:cTn xmlns:p="${NS.pml}" presetClass="path"><p:childTnLst><p:animMotion origin="layout" pathEditMode="relative" path="${path}"><p:cBhvr/></p:animMotion></p:childTnLst></p:cTn>`,
  ).root);
  expect(line('M -2.5E-6 .03 L +0.42 0 ')).toEqual([-2.5e-6,.03,.42,0]);
  expect(line('M 0 0 L 0 1 E')).toEqual([0,0,0,1]);
  for (const unsupported of ['M 0 0 l 1 1','M 0 0 L 1 1 Z E','M 0 0 L 1 1 L 2 2','M 0 0 L 2e999 0']) {
    expect(line(unsupported)).toBeUndefined();
  }
});
