import type { CellId } from "./types.ts";

export const ROWS = "ABCDEFGHIJKLMNOP";
export const COLUMNS = 30;

/** An original palette made by scripts/make-board.mjs. One line per row, A to P. */
const PALETTE = `
#764d00 #835800 #8f6300 #9b6e00 #a57900 #ad8300 #b48d00 #b99600 #bd9e00 #bea500 #bdac00 #bab100 #b6b600 #afba00 #a7be00 #9ec100 #92c506 #86c725 #79c836 #6bc743 #5cc54e #4cc156 #3cbd5c #2bb661 #17ae63 #00a563 #009a63 #008f60 #00825b #007555
#8b5700 #9b6400 #a97000 #b77d00 #c48b00 #cf9700 #d9a400 #e0af00 #e5ba00 #e8c400 #e8cd00 #e5d500 #dfdb00 #d7e100 #cce600 #bfeb00 #afef21 #9ef23a #8bf34d #77f15d #63ee6a #4ce974 #35e37b #17da7f #00d083 #00c383 #00b680 #00a87b #009974 #008a6b
#9d5d00 #af6b00 #c07900 #d08800 #e09700 #eea60c #f7b736 #fac44c #f9cb54 #f8d259 #f6d95b #f2df59 #ede557 #e4eb59 #d9ef5f #cdf468 #c0f773 #b2fa7e #a3fb88 #90fd8e #7ffd97 #69fe9d #52fea5 #00fba5 #00eda6 #00dfa4 #00cf9e #00be96 #00ad8c #009b80
#ab5e00 #be6d00 #d17c00 #e48b00 #f39e23 #f8ad44 #f8b755 #f8c063 #f8c96e #f8d175 #f7d879 #f4df79 #f0e577 #e8eb7a #def07e #d2f486 #c4f78f #b7f99a #aafaa3 #9efaac #90fab2 #80fbb7 #6efcbd #52fdc0 #26fec5 #00f5c4 #00e2ba #00cfaf #00bca2 #00a893
#b45b00 #c96900 #de7800 #f08916 #f69b3d #f7a652 #f6b164 #f5bc75 #f4c684 #f4cf90 #f4d797 #f5dd96 #f3e492 #ecea93 #e2f097 #d6f49e #c9f7a8 #bff7b5 #b4f7bd #a9f7c3 #9df8c7 #90f8cc #7efad0 #63fbd2 #44fcd6 #28fbd9 #00efd3 #00dac4 #00c5b4 #00b0a3
#bb5200 #d15f00 #e76d00 #f5822b #f59045 #f59d5a #f4a96d #f2b681 #f1c192 #f0cba0 #f1d4ab #f2dcb2 #f3e3b2 #f1e9aa #e7efad #daf4b4 #cff5c2 #c6f5cb #bdf5d1 #b3f5d6 #a7f6d9 #98f7dc #86f8df #70f8e2 #59f8e4 #3bf7e6 #06f5e7 #00ded5 #00c8c2 #00b2ae
#c24500 #d85000 #ed5d07 #f67334 #f5834b #f49160 #f29f74 #efac87 #edb998 #edc4a7 #edceb5 #eed8c0 #f0e0c9 #f2e7c8 #ecefc0 #ddf4c8 #d5f3d8 #cdf3de #c3f4e2 #b8f4e5 #acf4e8 #9df4ea #8af3ec #78f3ed #66f1ee #53efef #39edf0 #00dbe0 #00c6cb #00b1b6
#c43515 #db3d18 #f1481e #f8623e #f77353 #f48467 #f0947a #eda28b #ebae9b #eabaaa #e9c5b8 #ead0c4 #ecdad0 #efe4da #f2ecda #e0f3e2 #d7f3eb #cff1ee #c5f0ef #b9eff0 #abeef1 #9cedf3 #8febf3 #80e9f3 #70e7f4 #5de6f4 #46e4f4 #00d5e7 #00bfd0 #00abbb
#c42829 #db2d30 #f23337 #fc4d4c #f8645f #f37872 #ef8984 #ec9894 #eaa5a2 #e8b2b0 #e8bdbd #e8c8c9 #e9d2d5 #ecdce1 #ece2eb #e0e3ec #d9e4ec #d1e3ed #c8e2ed #bde1ee #b1e0ef #a3dff1 #93def2 #82ddf4 #71dbf5 #5edaf5 #47d8f6 #05caea #00b7d3 #00a4bd
#c31939 #da1c43 #f11e4e #fe395f #f85871 #f46f82 #f08191 #ec90a0 #ea9fad #e8acba #e8b7c6 #e8c1d1 #e8c8db #e4cce2 #dacce6 #cdcbe3 #c6cde4 #c0cfe5 #b8cfe6 #aecee8 #a3ceea #97ceed #8acef0 #79cdf2 #6accf3 #57cbf4 #41c9f5 #02bde9 #00acd3 #009abd
#c00748 #d60554 #ec0061 #ff1d72 #f94a82 #f56491 #f1789f #ee89ad #ec96b8 #eaa0c3 #e9a9ce #e5afd6 #dfb3dd #d7b4e2 #cab4e3 #bbb2e0 #b2b4e0 #abb7e1 #a3b9e2 #9abae4 #90bae7 #83baea #75baed #67b9ee #58b8ef #45b7f0 #2eb7f1 #00abe3 #009dce #008eb9
#b90053 #cd0061 #e20071 #f70082 #fc3693 #f854a0 #f468ad #f176b8 #ee81c2 #e98bcb #e492d3 #dd97db #d599e1 #ca99e6 #bb9ae4 #ac98e2 #a09ae2 #969de2 #8ea0e3 #85a2e5 #7aa3e7 #6ea4ea #62a4eb #55a5eb #43a3eb #30a3ec #009ee6 #0095d5 #008ac2 #007eae
#ae005b #c1006a #d4007b #e6008c #f7009f #fb2baf #f745ba #f257c3 #ec64cc #e66ed5 #df73dc #d677e3 #cb78ea #bd7aeb #ae7cea #9e7be9 #907ce8 #8580e8 #7a84e9 #7087eb #658aed #5b8cec #4e8deb #3f8dea #2f8eea #118be6 #0086d7 #007ec4 #0077b4 #006da2
#9e005d #b0006d #bf007c #ce008d #db009e #e600b0 #ed0ac1 #eb29cd #e639d6 #df44de #d64be5 #cb50eb #bf53ef #b255f2 #a355f4 #9355f3 #8557f3 #785bf3 #6c5ff4 #6064f5 #556af3 #4a6ef1 #3a70ee #2c72eb #1972e3 #0070d7 #006ec6 #0069b5 #0063a5 #005c94
#8b005a #990068 #a50076 #b10085 #bb0093 #c300a3 #c800b1 #cb00bf #ca0dcb #c618d5 #bf20dd #b725e4 #ac27e9 #a128ed #9427ef #8725f1 #7a23f3 #6e2af4 #6231f2 #573bf1 #4c44ee #414beb #344fe6 #2452de #1254d7 #0055c7 #0056b4 #0053a2 #005093 #004a83
#730051 #7f005d #89006a #920076 #990082 #9f008f #a2009a #a400a5 #a300ae #a000b7 #9c00bf #9600c5 #8e00ca #8500cd #7c00cf #7100d0 #6700d1 #5e08d1 #5618d0 #4d23cf #442bcd #3b30ca #3236c5 #273abf #1b3cb8 #0e3eae #003ea3 #003f91 #003c80 #003871
`;

export interface Cell {
  id: CellId;
  row: number;
  column: number;
  color: string;
}

/** All 480 cells, row by row. */
export const CELLS: Cell[] = PALETTE.trim()
  .split(/\s+/)
  .map((color, i) => {
    const row = Math.floor(i / COLUMNS);
    const column = i % COLUMNS;
    return { id: `${ROWS[row]}${column + 1}`, row, column, color };
  });

export const cellById = new Map(CELLS.map((cell) => [cell.id, cell]));
