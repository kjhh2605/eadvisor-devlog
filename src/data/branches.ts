// 갈래 정의. 위에서 아래 순서가 그래프의 줄 순서이자 분야 단추 · 이어 읽는 순서다.
//   분야: 「시작」에서 뻗는다(id · name · desc). desc는 그 분야가 답하는 물음으로, 목록과 글 옆에 보인다.
//   갈라진 주제: 한 주제가 따로 이어질 때 더한다. parent = 속한 분야, from = 갈라져 나온 글의 id(폴더 이름).
//               그 분야 바로 아래에 적고, 글이 한 편도 없으면 그리지 않는다.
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
  { id: 'why', name: '문제 정의', desc: '누구의 어떤 문제를 풀지' },
  { id: 'plan', name: '기획', desc: '무엇을 만들고 무엇을 뺄지' },
  { id: 'ux', name: '화면 설계', desc: '정보를 어떤 구조와 흐름으로 보여 줄지' },
  { id: 'ux-time', name: '시간표', parent: 'ux', from: 'zoom' },
  { id: 'design', name: '디자인', desc: '색 · 글자 · 부품 · 움직임의 규칙' },
  { id: 'design-fx', name: '입자 연출', parent: 'design', from: 'paper', done: true },
  { id: 'data', name: '데이터', desc: '추천의 근거와 데이터의 모양' },
  { id: 'fe', name: '프런트엔드', desc: '화면을 어떻게 코드로 옮길지' },
  { id: 'be', name: '백엔드 · AI', desc: '서버와 에이전트를 어떻게 짤지' },
  { id: 'way', name: '일하는 방식', desc: '혼자, 그리고 AI와 어떻게 일할지' },
];
