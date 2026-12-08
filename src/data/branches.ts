// 갈래 정의. 위에서 아래 순서가 그래프의 줄 순서이자 분야 단추 · 이어 읽는 순서다.
//   분야: 「시작」에서 뻗는다(id · name · desc). desc는 그 분야가 답하는 물음으로, 목록과 글 옆에 보인다.
//   갈라진 주제: 한 주제가 따로 이어질 때 더한다. parent = 속한 분야, from = 특정 글에서 갈라질 때 그 글의 id(폴더 이름).
//               그 분야 바로 아래에 적는다. from이 없으면 분야에서 갈라진다.
//   done: true면 매듭지은 갈래(끝에 점), 아니면 이어지는 중(끝에 점선).
export interface Branch {
  id: string;
  name: string;
  desc?: string;
  parent?: string;
  from?: string;
  done?: boolean;
}

export const BRANCHES: Branch[] = [
  { id: 'plan', name: '기획', desc: '누구의 문제를 풀고 무엇을 만들지' },
  { id: 'design', name: '디자인', desc: '화면과 사용 흐름을 어떻게 설계할지' },
  { id: 'fe', name: 'FE', desc: '화면을 어떻게 구현할지' },
  { id: 'be', name: 'BE', desc: '서버와 서비스 기능을 어떻게 만들지' },
  { id: 'be-architecture', name: '아키텍처', parent: 'be' },
  { id: 'be-spring', name: 'Spring Boot', parent: 'be' },
  { id: 'be-ai', name: 'AI', parent: 'be' },
  { id: 'way', name: '작업 환경', desc: '하네스와 스킬을 포함한 개발 환경' },
];
