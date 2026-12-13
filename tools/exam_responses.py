"""Midterm open responses. The reader keeps results separate from the working.

Keys pair the source exam ID with the original question number. Each string is
one paragraph. A prompt replaces a PDF crop when a full transcription is available.
"""

OPEN_RESPONSES = {
    "26500e1-f2022-8": {
        "prompt": [
            r"Let \(T:\mathbb R^2\to\mathbb R^3\) be the linear transformation for which",
            r"\[T\!\left(\begin{bmatrix}1\\1\end{bmatrix}\right)=\begin{bmatrix}3\\2\\1\end{bmatrix}\quad\text{and}\quad T\!\left(\begin{bmatrix}1\\2\end{bmatrix}\right)=\begin{bmatrix}1\\0\\2\end{bmatrix}.\]",
            r"(4 points) (1) Let \(A\) be the standard matrix of \(T\), find \(A\).",
            r"(2 points) (2) Find the image of the vector \(\mathbf u=\begin{bmatrix}1\\3\end{bmatrix}\).",
            r"(4 points) (3) Is the vector \(\mathbf b=\begin{bmatrix}0\\-2\\5\end{bmatrix}\) in the range of \(T\)? If so, find all the vectors \(\mathbf x\) in \(\mathbb R^2\) such that \(T(\mathbf x)=\mathbf b\).",
        ],
        "answer": [
            r"(1) \(A=\begin{bmatrix}5&-2\\4&-2\\0&1\end{bmatrix}\).",
            r"(2) \(T(\mathbf u)=(-1,-2,3)^T\).",
            r"(3) Yes. The only solution is \(\mathbf x=(2,5)^T\).",
        ],
        "solution": [
            r"Call the columns of \(A\) \(\mathbf a_1\) and \(\mathbf a_2\). The two given images are \(\mathbf a_1+\mathbf a_2\) and \(\mathbf a_1+2\mathbf a_2\). Subtract the first from the second to get \(\mathbf a_2=(-2,-2,1)^T\). Then \(\mathbf a_1=(3,2,1)^T-\mathbf a_2=(5,4,0)^T\).",
            r"For \(\mathbf u\), take \(\mathbf a_1+3\mathbf a_2=(-1,-2,3)^T\).",
            r"For \(A\mathbf x=\mathbf b\), the last row gives \(x_2=5\). The first row gives \(5x_1-10=0\), so \(x_1=2\). The middle row checks since \(4(2)-2(5)=-2\).",
        ],
    },
    "26500e1-f2022-9": {
        "prompt": [
            r"Consider the linear system",
            r"\[\begin{aligned}x+2y+3z&=2\\y+az&=-4\\2x+5y+a^2z&=a-3.\end{aligned}\]",
            r"(4 points) (1) Find a row echelon form for the augmented matrix of the system.",
            r"(2 points) (2) For which value(s) of \(a\) does this system have an infinite number of solutions?",
            r"(2 points) (3) For which value(s) of \(a\) does this system have no solution?",
            r"(2 points) (4) For which value(s) of \(a\) does this system have a unique solution?",
        ],
        "answer": [
            r"(1) \(\left[\begin{array}{ccc|c}1&2&3&2\\0&1&a&-4\\0&0&(a-3)(a+2)&a-3\end{array}\right]\).",
            r"(2) Infinitely many for \(a=3\).",
            r"(3) No solution for \(a=-2\).",
            r"(4) A unique solution for \(a\ne 3,-2\).",
        ],
        "solution": [
            r"Replace \(R_3\) with \(R_3-2R_1\) to get \([0,1,a^2-6\mid a-7]\). Subtract \(R_2\) from that row to get \([0,0,a^2-a-6\mid a-3]\).",
            r"The last equation is \((a-3)(a+2)z=a-3\). Check when the coefficient of \(z\) is zero before dividing.",
            r"At \(a=3\) it reads \(0=0\), so \(z\) is free. At \(a=-2\) it reads \(0=-5\), which is impossible. Every other value gives a pivot in each variable column.",
        ],
    },
    "26500e1-f2022-10": {
        "prompt": [
            r"Let",
            r"\[A=\begin{bmatrix}1&2&0&-1&2\\2&3&1&-3&7\\3&4&1&-3&9\end{bmatrix}.\]",
            r"(5 points) (1) Find the REDUCED row echelon form for the matrix \(A\).",
            r"(5 points) (2) Find a basis for the null space of \(A\).",
        ],
        "answer": [
            r"(1) \(\begin{bmatrix}1&0&0&1&2\\0&1&0&-1&0\\0&0&1&-2&3\end{bmatrix}\).",
            r"(2) One basis is \((-1,1,2,1,0)^T\) and \((-2,0,-3,0,1)^T\).",
        ],
        "solution": [
            r"Use \(R_2\gets 2R_1-R_2\) and \(R_3\gets R_3-3R_1\). The new rows are \([0,1,-1,1,-3]\) and \([0,-2,1,0,3]\).",
            r"Now \(R_3\gets -(R_3+2R_2)\) gives \([0,0,1,-2,3]\). Add this row to \(R_2\) and then subtract \(2R_2\) from \(R_1\).",
            r"Let \(x_4=s\) and \(x_5=t\). The pivot equations give \(x_1=-s-2t\), \(x_2=s\) and \(x_3=2s-3t\). Setting \((s,t)\) to \((1,0)\) and \((0,1)\) gives the two basis vectors.",
        ],
    },
    "26500e1-f2023-8": {
        "prompt": [
            r"Consider the linear system",
            r"\[\begin{bmatrix}1&1&a\\0&1&a^2-2\\3&2&2\end{bmatrix}\mathbf x=\begin{bmatrix}1\\a\\3\end{bmatrix}.\]",
            r"(4 points) (1) Find a row echelon form for the augmented matrix of the system.",
            r"(2 points) (2) For which value(s) of \(a\) does this system have an infinite number of solutions?",
            r"(2 points) (3) For which value(s) of \(a\) does this system have no solution?",
            r"(2 points) (4) For which value(s) of \(a\) does this system have a unique solution?",
        ],
        "answer": [
            r"(1) \(\left[\begin{array}{ccc|c}1&1&a&1\\0&1&a^2-2&a\\0&0&a(a-3)&a\end{array}\right]\).",
            r"(2) \(a=0\). (3) \(a=3\). (4) \(a\ne 0,3\).",
        ],
        "solution": [
            r"Subtract three times row 1 from row 3 to get \([0,-1,2-3a\mid 0]\). Add row 2 to row 3. The last equation is now \(a(a-3)x_3=a\).",
            r"At \(a=0\) this says \(0=0\), leaving \(x_3\) free. At \(a=3\) it says \(0=3\), which is impossible.",
            r"For any other value, the last row determines \(x_3\) and the first two rows determine \(x_2\) and \(x_1\).",
        ],
    },
    "26500e1-f2023-9": {
        "prompt": [
            r"Let",
            r"\[A=\begin{bmatrix}1&0&-1&-2&3\\2&0&-3&-4&5\\5&0&-6&-10&14\end{bmatrix}.\]",
            r"(5 points) (1) Find the REDUCED row echelon form for the matrix \(A\).",
            r"(5 points) (2) Find a basis for the null space of \(A\).",
        ],
        "answer": [
            r"(1) \(\begin{bmatrix}1&0&0&-2&4\\0&0&1&0&1\\0&0&0&0&0\end{bmatrix}\).",
            r"(2) One basis is \((0,1,0,0,0)^T\), \((2,0,0,1,0)^T\), \((-4,0,-1,0,1)^T\).",
        ],
        "solution": [
            r"Subtract \(2R_1\) from \(R_2\) and \(5R_1\) from \(R_3\). Both become \([0,0,-1,0,-1]\). Subtract row 2 from row 3, negate row 2, then add it to row 1.",
            r"From the two nonzero rows, \(x_1=2x_4-4x_5\) and \(x_3=-x_5\). Set one of \(x_2,x_4,x_5\) equal to 1 at a time with the other two equal to 0 to get the three basis vectors.",
        ],
    },
    "26500e1-f2023-10": {
        "prompt": [
            r"Consider the given matrix \(A=\begin{bmatrix}0&1&2&3\\0&0&3&0\\0&1&1&1\\2&0&0&1\end{bmatrix}\).",
            r"(5 points) (1) Find the determinant of matrix A by expanding along the first column.",
            r"(5 points) (2) Let matrix \(B\) be the inverse matrix of the matrix \(A\), and \(B=[b_{ij}]\). Find \(b_{32}\).",
        ],
        "answer": [
            r"(1) \(\det A=12\). (2) \(b_{32}=\frac13\).",
        ],
        "solution": [
            r"The only nonzero entry in column 1 is the 2 in row 4. Its cofactor sign is negative, so \(\det A=-2\begin{vmatrix}1&2&3\\0&3&0\\1&1&1\end{vmatrix}=-2(3)(1-3)=12\).",
            r"Column 2 of \(B\) solves \(A\mathbf x=\mathbf e_2\). Row 2 reads \(3x_3=1\), so the third entry of that column is \(\frac13\).",
        ],
    },
    "26500e1-f2024-8": {
        "prompt": [
            r"Let \(A=\begin{bmatrix}1&2&4\\0&2&5\\3&2&2\end{bmatrix}\).",
            r"(5 points) (1) For what value of \(r\) is the system \(A\mathbf x=\begin{bmatrix}2\\3\\r\end{bmatrix}\) consistent?",
            r"(5 points) (2) Let \(\mathcal B=\left\{\begin{bmatrix}1\\0\\3\end{bmatrix},\begin{bmatrix}2\\2\\2\end{bmatrix}\right\}\) be a basis for the column space of \(A\). Determine if \(\mathbf b=\begin{bmatrix}1\\4\\-5\end{bmatrix}\) is in the column space of \(A\), and if it is, find the coordinate vector of \(\mathbf b\) relative to the ordered basis \(\mathcal B\).",
        ],
        "answer": [
            r"(1) \(r=0\).",
            r"(2) Yes. \([\mathbf b]_{\mathcal B}=(-3,2)^T\).",
        ],
        "solution": [
            r"The third row of \(A\) equals three times row 1 minus twice row 2. For consistency the same relation must hold on the right, giving \(r=3(2)-2(3)=0\). The first two equations are independent, so this is sufficient.",
            r"Write \(\mathbf b=c_1(1,0,3)^T+c_2(2,2,2)^T\). The second entry gives \(2c_2=4\), so \(c_2=2\). The first gives \(c_1+4=1\), so \(c_1=-3\).",
            r"The last entry is \(3(-3)+2(2)=-5\), confirming that this combination gives \(\mathbf b\).",
        ],
    },
    "26500e1-f2024-9": {
        "prompt": [
            r"Let",
            r"\[A=\begin{bmatrix}1&2&1&2\\1&2&2&4\\1&2&3&6\\1&2&4&8\end{bmatrix}.\]",
            r"(5 points) (1) Find the REDUCED row echelon form for the matrix \(A\).",
            r"(5 points) (2) Find a basis for the null space of \(A\).",
        ],
        "answer": [
            r"(1) \(\begin{bmatrix}1&2&0&0\\0&0&1&2\\0&0&0&0\\0&0&0&0\end{bmatrix}\).",
            r"(2) \(\{(-2,1,0,0)^T,(0,0,-2,1)^T\}\).",
        ],
        "solution": [
            r"Subtract row 1 from each lower row. Row 2 becomes \([0,0,1,2]\), and rows 3 and 4 are twice and three times this row.",
            r"Subtract those multiples to clear rows 3 and 4. Subtract the new row 2 from row 1 to clear the entry above the second pivot.",
            r"Setting the result times \(\mathbf x\) equal to zero gives \(x_1=-2x_2\) and \(x_3=-2x_4\). Choosing \((x_2,x_4)=(1,0)\) and \((0,1)\) gives the basis.",
        ],
    },
    "26500e1-f2024-10": {
        "prompt": [
            r"Consider the given matrix \(A=\begin{bmatrix}1&2&3&4\\0&1&2&0\\0&1&0&0\\2&3&4&5\end{bmatrix}\).",
            r"(5 points) (1) Find the determinant of matrix A by expanding along the third row.",
            r"(5 points) (2) Let matrix \(B\) be the inverse matrix of matrix \(A\), and \(B=[b_{ij}]\). Find \(b_{14}\).",
        ],
        "answer": [
            r"(1) \(\det A=6\). (2) \(b_{14}=\frac43\).",
        ],
        "solution": [
            r"Row 3 has just one nonzero entry. Its cofactor sign is negative, so \(\det A=-\begin{vmatrix}1&3&4\\0&2&0\\2&4&5\end{vmatrix}=-2(5-8)=6\).",
            r"Column 4 of \(A^{-1}\) solves \(A\mathbf x=\mathbf e_4\). Rows 3 and 2 give \(x_2=x_3=0\). The remaining equations are \(x_1+4x_4=0\) and \(2x_1+5x_4=1\).",
            r"Substitute \(x_1=-4x_4\) to get \(-3x_4=1\). Then \(b_{14}=x_1=\frac43\).",
        ],
    },
    "26500e1-s2022-8": {
        "prompt": [
            r"Let \(T:\mathbb R^3\to\mathbb R^3\) be a linear transformation with",
            r"\[T\!\left(\begin{bmatrix}1\\0\\0\end{bmatrix}\right)=\begin{bmatrix}1\\0\\5\end{bmatrix},\quad T\!\left(\begin{bmatrix}0\\1\\0\end{bmatrix}\right)=\begin{bmatrix}2\\1\\6\end{bmatrix},\quad T\!\left(\begin{bmatrix}0\\0\\1\end{bmatrix}\right)=\begin{bmatrix}3\\4\\0\end{bmatrix}.\]",
            r"(2 points) (1) Let \(A\) be the standard matrix of \(T\), find \(A\).",
            r"(3 points) (2) Find the image of the vector \(\mathbf u=\begin{bmatrix}1\\2\\-1\end{bmatrix}\).",
            r"(5 points) (3) Is the vector \(\mathbf b=\begin{bmatrix}10\\6\\27\end{bmatrix}\) in the range of \(T\)? If so, find a vector \(\mathbf x\) in \(\mathbb R^3\) such that \(T(\mathbf x)=\mathbf b\).",
        ],
        "answer": [
            r"(1) \(A=\begin{bmatrix}1&2&3\\0&1&4\\5&6&0\end{bmatrix}\).",
            r"(2) \(T(\mathbf u)=(2,-2,17)^T\).",
            r"(3) Yes. \(\mathbf x=(3,2,1)^T\).",
        ],
        "solution": [
            r"The inputs are the three standard basis vectors. Put their images in columns 1, 2 and 3 of \(A\) in that order.",
            r"Multiply by \(\mathbf u\) to get \(A\mathbf u=(1+4-3,\,2-4,\,5+12)^T=(2,-2,17)^T\).",
            r"For \(A\mathbf x=\mathbf b\), row 2 gives \(x_2=6-4x_3\). Substitute into row 1 to get \(x_1=5x_3-2\). Now row 3 reads \(5(5x_3-2)+6(6-4x_3)=27\). This gives \(x_3=1\), \(x_2=2\) and \(x_1=3\).",
        ],
    },
    "26500e1-s2022-9": {
        "prompt": [
            r"Consider the following matrix",
            r"\[A=\begin{bmatrix}1&0&-5&1&4\\-2&1&6&-2&-2\\0&2&-8&1&9\end{bmatrix}.\]",
            r"(4 points) (1) Find the REDUCED row echelon form for the matrix \(A\).",
            r"(4 points) (2) Find a basis for the null space of \(A\).",
            r"(2 points) (3) Find a basis for the column space of \(A\).",
        ],
        "answer": [
            r"(1) \(\begin{bmatrix}1&0&-5&0&7\\0&1&-4&0&6\\0&0&0&1&-3\end{bmatrix}\).",
            r"(2) \(\{(5,4,1,0,0)^T,\,(-7,-6,0,3,1)^T\}\).",
            r"(3) \(\{(1,-2,0)^T,\,(0,1,2)^T,\,(1,-2,1)^T\}\).",
        ],
        "solution": [
            r"Use \(R_2\gets R_2+2R_1\) to get \([0,1,-4,0,6]\). Then \(R_3\gets R_3-2R_2\) gives \([0,0,0,1,-3]\). Subtract \(R_3\) from \(R_1\) to clear column 4.",
            r"In \(A\mathbf x=0\), let \(x_3=s\) and \(x_5=t\). The other variables are \(x_1=5s-7t\), \(x_2=4s-6t\) and \(x_4=3t\). The coefficients of \(s\) and \(t\) give the two null space vectors.",
            r"The pivots occur in columns 1, 2 and 4. Take those columns from the original matrix for a column space basis.",
        ],
    },
    "26500e1-s2022-10": {
        "prompt": [
            r"Consider the following matrix",
            r"\[A=\begin{bmatrix}0&1&2\\1&0&3\\4&-3&8\end{bmatrix}.\]",
            r"(3 points) (1) Find the determinant of \(A\).",
            r"(3 points) (2) Find the determinant of \(2A\) and the determinant of \((2A)^{-1}\).",
            r"(4 points) (3) Let \(B\) be the inverse matrix of \(A\), find the \((2,3)\)-entry of matrix \(B\).",
        ],
        "answer": [
            r"(1) \(\det A=-2\).",
            r"(2) \(\det(2A)=-16\) and \(\det((2A)^{-1})=-1/16\).",
            r"(3) \(b_{23}=-1\).",
        ],
        "solution": [
            r"Expand along the first row. The nonzero terms give \(-(8-12)+2(-3)=-2\).",
            r"Scaling all three rows by 2 multiplies the determinant by \(2^3\). Thus \(\det(2A)=8(-2)=-16\). Inverting takes the reciprocal.",
            r"The cofactor indices swap in the inverse. Use \(b_{23}=C_{32}/\det A\). Deleting row 3 and column 2 gives \(C_{32}=-\det\begin{bmatrix}0&2\\1&3\end{bmatrix}=2\), so \(b_{23}=2/(-2)=-1\).",
        ],
    },
    "26500e1-s2023-8": {
        "prompt": [
            r"Let \(T:\mathbb R^2\to\mathbb R^2\) be the linear transformation for which",
            r"\[T\!\left(\begin{bmatrix}1\\1\end{bmatrix}\right)=\begin{bmatrix}3\\4\end{bmatrix}\quad\text{and}\quad T\!\left(\begin{bmatrix}-1\\1\end{bmatrix}\right)=\begin{bmatrix}-1\\-2\end{bmatrix}.\]",
            r"(4 points) (1) Find \(T\!\left(\begin{bmatrix}1\\0\end{bmatrix}\right)\) and \(T\!\left(\begin{bmatrix}0\\1\end{bmatrix}\right)\).",
            r"(4 points) (2) Let \(A\) be the standard matrix of \(T\), find \(A\) and \(A^{-1}\).",
            r"(2 points) (3) Let \(\mathbf b=\begin{bmatrix}7\\9\end{bmatrix}\), find all the vectors \(\mathbf x\) in \(\mathbb R^2\) such that \(T(\mathbf x)=\mathbf b\).",
        ],
        "answer": [
            r"(1) \(T(\mathbf e_1)=(2,3)^T\) and \(T(\mathbf e_2)=(1,1)^T\).",
            r"(2) \(A=\begin{bmatrix}2&1\\3&1\end{bmatrix}\) and \(A^{-1}=\begin{bmatrix}-1&1\\3&-2\end{bmatrix}\).",
            r"(3) \(\mathbf x=(2,3)^T\).",
        ],
        "solution": [
            r"The difference of the given inputs is \(2\mathbf e_1\). Their sum is \(2\mathbf e_2\). By linearity, subtract the outputs and divide by 2 to get \((2,3)^T\). Add them and divide by 2 to get \((1,1)^T\).",
            r"These are the columns of \(A\). Its determinant is \(2-3=-1\). Swap the diagonal entries, negate the off-diagonal entries and divide by \(-1\) to get \(A^{-1}\).",
            r"Multiply \(A^{-1}\mathbf b=(-7+9,21-18)^T=(2,3)^T\). Since \(A\) is invertible this is the only solution.",
        ],
    },
    "26500e1-s2023-9": {
        "prompt": [
            r"Consider the linear system",
            r"\[\begin{aligned}x-z&=1\\x+y+(h-1)z&=3\\2y+(h^2-3)z&=h+1.\end{aligned}\]",
            r"(4 points) (1) Find a row echelon form for the augmented matrix of the system.",
            r"(2 points) (2) For which value(s) of \(h\) does this system have an infinite number of solutions?",
            r"(2 points) (3) For which value(s) of \(h\) does this system have no solution?",
            r"(2 points) (4) For which value(s) of \(h\) does this system have a unique solution?",
        ],
        "answer": [
            r"(1) \(\left[\begin{array}{ccc|c}1&0&-1&1\\0&1&h&2\\0&0&(h-3)(h+1)&h-3\end{array}\right]\).",
            r"(2) Infinitely many for \(h=3\).",
            r"(3) No solution for \(h=-1\).",
            r"(4) A unique solution for \(h\notin\{3,-1\}\).",
        ],
        "solution": [
            r"Subtract the first equation from the second to get \(y+hz=2\). Now subtract twice this equation from the last equation.",
            r"The last row gives \((h^2-2h-3)z=h-3\), or \((h-3)(h+1)z=h-3\).",
            r"When \(h=3\) the last equation reads \(0=0\), so \(z\) is free. When \(h=-1\) it reads \(0=-4\). Otherwise solve for \(z\), then \(y\) and \(x\), with no free variables.",
        ],
    },
    "26500e1-s2023-10": {
        "prompt": [
            r"Let",
            r"\[A=\begin{bmatrix}1&0&2&4&11\\1&0&5&13&20\\2&0&4&12&22\\3&0&2&0&21\end{bmatrix}.\]",
            r"(4 points) (1) Find the REDUCED row echelon form for the matrix \(A\).",
            r"(3 points) (2) Find a basis for the column space of \(A\).",
            r"(3 points) (3) Find a basis for the null space of \(A\).",
        ],
        "answer": [
            r"(1) \(\begin{bmatrix}1&0&0&0&5\\0&0&1&0&3\\0&0&0&1&0\\0&0&0&0&0\end{bmatrix}\).",
            r"(2) One basis is \((1,1,2,3)^T\), \((2,5,4,2)^T\), \((4,13,12,0)^T\).",
            r"(3) One basis is \((0,1,0,0,0)^T\) and \((-5,0,-3,0,1)^T\).",
        ],
        "solution": [
            r"Subtract 1, 2 and 3 copies of \(R_1\) from rows 2, 3 and 4, respectively. Divide the new \(R_2\) by 3 and \(R_3\) by 4. This gives \([0,0,1,3,3]\) and \([0,0,0,1,0]\). Adding four copies of the new \(R_2\) to \(R_4\) clears it.",
            r"Use \(R_3\) to clear column 4 above the pivot, then use \(R_2\) to clear column 3 above its pivot. The pivot columns are 1, 3 and 4. Take those columns from the original \(A\).",
            r"For the null space, \(x_2=s\) and \(x_5=t\) are free. The other entries are \(x_1=-5t\), \(x_3=-3t\) and \(x_4=0\). Collect the vectors multiplying \(s\) and \(t\).",
        ],
    },
    "26500e1-s2024-8": {
        "prompt": [
            r"Let",
            r"\[A=\begin{bmatrix}1&3&-1&1&3\\1&3&0&3&6\\-2&-6&2&-2&-6\end{bmatrix}.\]",
            r"(3 points) (1) Find the REDUCED row echelon form for the matrix \(A\).",
            r"(2 points) (2) Find the rank of \(A\).",
            r"(5 points) (3) Find a basis for the null space of \(A\).",
        ],
        "answer": [
            r"(1) \(\begin{bmatrix}1&3&0&3&6\\0&0&1&2&3\\0&0&0&0&0\end{bmatrix}\).",
            r"(2) \(\operatorname{rank} A=2\).",
            r"(3) One basis is \((-3,1,0,0,0)^T\), \((-3,0,-2,1,0)^T\), \((-6,0,-3,0,1)^T\).",
        ],
        "solution": [
            r"Subtract row 1 from row 2 and add twice row 1 to row 3. Row 2 becomes \([0,0,1,2,3]\) and row 3 vanishes. Add the new row 2 to row 1.",
            r"The pivots are in columns 1 and 3, giving rank 2. Setting \(A\mathbf x=0\) gives \(x_1=-3x_2-3x_4-6x_5\) and \(x_3=-2x_4-3x_5\).",
            r"Set each of \(x_2,x_4,x_5\) equal to 1 in turn with the other two equal to 0. These give the three independent null vectors.",
        ],
    },
    "26500e1-s2024-9": {
        "prompt": [
            r"Consider the matrix",
            r"\[A=\begin{bmatrix}1&2&7\\1&3&4\\2&5&8\end{bmatrix}\]",
            r"(5 points) (1) Find the determinant of \(A\).",
            r"(5 points) (2) Let \(B=[b_{ij}]\) be the inverse matrix of \(A\), find \(b_{23}\).",
        ],
        "answer": [
            r"(1) \(\det A=-3\). (2) \(b_{23}=-1\).",
        ],
        "solution": [
            r"Subtract row 1 from row 2 and twice row 1 from row 3. Then subtract the new row 2 from row 3. These operations preserve the determinant and give diagonal entries \(1,1,-3\) in an upper triangular matrix.",
            r"For the inverse entry, use the cofactor with the indices reversed. Delete row 3 and column 2 of the original matrix, giving \(C_{32}=(-1)^5(4-7)=3\). Then \(b_{23}=C_{32}/\det A=-1\).",
        ],
    },
    "26500e1-s2024-10": {
        "prompt": [
            r"Let \(T:\mathbb R^2\to\mathbb R^3\) be a linear transformation with",
            r"\[T\!\left(\begin{bmatrix}1\\1\end{bmatrix}\right)=\begin{bmatrix}0\\2\\4\end{bmatrix},\quad T\!\left(\begin{bmatrix}1\\2\end{bmatrix}\right)=\begin{bmatrix}-1\\2\\9\end{bmatrix}.\]",
            r"(4 points) (1) Find \(T\!\left(\begin{bmatrix}1\\0\end{bmatrix}\right)\) and \(T\!\left(\begin{bmatrix}0\\1\end{bmatrix}\right)\).",
            r"(2 points) (2) Let \(A\) be the standard matrix of \(T\), find \(A\).",
            r"(4 points) (3) Find \(h\) such that the vector \(\mathbf b=\begin{bmatrix}4\\1\\h\end{bmatrix}\) is in the range of \(T\).",
        ],
        "answer": [
            r"(1) \(T(\mathbf e_1)=(1,2,-1)^T\) and \(T(\mathbf e_2)=(-1,0,5)^T\).",
            r"(2) \(A=\begin{bmatrix}1&-1\\2&0\\-1&5\end{bmatrix}\). (3) \(h=-18\).",
        ],
        "solution": [
            r"Subtract the first input from the second to get \(\mathbf e_2\). Subtract the outputs in the same order to get \(T(\mathbf e_2)=(-1,0,5)^T\).",
            r"Subtract this vector from \((0,2,4)^T\) to get \(T(\mathbf e_1)\). Put the two images in order as columns of \(A\).",
            r"For \(A(x,y)^T=\mathbf b\) the first two rows give \(x-y=4\) and \(2x=1\). Thus \(x=\frac12\) and \(y=-\frac72\). The last row gives \(h=-x+5y=-18\).",
        ],
    },
    "26500e2-f2022-8": {
        "prompt": [
            r"Let \(T:M_{2\times 2}\to M_{2\times 2}\) be a linear map defined as \(A\mapsto A+A^T\).",
            r"(2 points) (1) Find \(T\!\left(\begin{bmatrix}1&2\\3&4\end{bmatrix}\right)\).",
            r"(4 points) (2) Find a basis for the range of \(T\).",
            r"(4 points) (3) Find a basis for the kernel of \(T\).",
        ],
        "answer": [
            r"(1) \(\begin{bmatrix}2&5\\5&8\end{bmatrix}\).",
            r"(2) A basis is \(\left\{\begin{bmatrix}1&0\\0&0\end{bmatrix},\begin{bmatrix}0&1\\1&0\end{bmatrix},\begin{bmatrix}0&0\\0&1\end{bmatrix}\right\}\).",
            r"(3) A basis is \(\left\{\begin{bmatrix}0&1\\-1&0\end{bmatrix}\right\}\).",
        ],
        "solution": [
            r"For \(A=\begin{bmatrix}a&b\\c&d\end{bmatrix}\), adding its transpose gives \(T(A)=\begin{bmatrix}2a&b+c\\b+c&2d\end{bmatrix}\). Plugging in \(1,2,3,4\) gives the first answer.",
            r"The output is symmetric. Any symmetric matrix \(S\) occurs because \(T(S/2)=S\). The two diagonal entries and the shared off-diagonal entry can be chosen independently. Set one at a time to 1 and the others to 0 to get a basis.",
            r"For the kernel, set every output entry to zero. Then \(a=d=0\) and \(c=-b\), so the input is \(b\begin{bmatrix}0&1\\-1&0\end{bmatrix}\).",
        ],
    },
    "26500e2-f2022-9": {
        "prompt": [
            r"(6 points) (1) Find all the eigenvalues of matrix \(A=\begin{bmatrix}4&0&0\\1&2&1\\-1&2&3\end{bmatrix}\), and find a basis for the eigenspace corresponding to each of the eigenvalues.",
            r"(4 points) (2) Find an invertible matrix \(P\) and a diagonal matrix \(D\) such that",
            r"\[\begin{bmatrix}4&0&0\\1&2&1\\-1&2&3\end{bmatrix}=PDP^{-1}.\]",
        ],
        "answer": [
            r"(1) \(\lambda=1\) has basis \(\{(0,1,-1)^T\}\). For the repeated eigenvalue \(\lambda=4\), a basis is \(\{(2,1,0)^T,\,(-1,0,1)^T\}\).",
            r"(2) \(P=\begin{bmatrix}0&2&-1\\1&1&0\\-1&0&1\end{bmatrix}\) and \(D=\operatorname{diag}(1,4,4)\).",
        ],
        "solution": [
            r"Expand \(\det(A-\lambda I)\) across the first row. It equals \((4-\lambda)[(2-\lambda)(3-\lambda)-2]=(4-\lambda)^2(1-\lambda)\).",
            r"At \(\lambda=1\), \((A-I)\mathbf v=0\) gives \(x=0\) and \(y=-z\). Take \(y=1\).",
            r"At \(\lambda=4\), the only independent equation is \(x-2y+z=0\). Choosing \((y,z)=(1,0)\) and \((0,1)\) gives two independent vectors.",
            r"Put all three vectors in \(P\) as columns. Put their eigenvalues in the same order in \(D\). The columns are independent, and \(AP=PD\), so \(A=PDP^{-1}\).",
        ],
    },
    "26500e2-f2022-10": {
        "prompt": [
            r"(4 points) (1) Find the eigenvalues and corresponding eigenvectors of the matrix",
            r"\[A=\begin{bmatrix}-5&1\\4&-2\end{bmatrix}.\]",
            r"(2 points) (2) Find a general solution to the system of differential equations",
            r"\[\begin{bmatrix}x'(t)\\y'(t)\end{bmatrix}=\begin{bmatrix}-5&1\\4&-2\end{bmatrix}\begin{bmatrix}x(t)\\y(t)\end{bmatrix}.\]",
            r"(4 points) (3) Let \(\begin{bmatrix}x(t)\\y(t)\end{bmatrix}\) be a particular solution to the initial value problem",
            r"\[\begin{bmatrix}x'(t)\\y'(t)\end{bmatrix}=\begin{bmatrix}-5&1\\4&-2\end{bmatrix}\begin{bmatrix}x(t)\\y(t)\end{bmatrix},\quad \begin{bmatrix}x(0)\\y(0)\end{bmatrix}=\begin{bmatrix}3\\7\end{bmatrix}.\]",
            r"Find \(x(1)+y(1)\).",
        ],
        "answer": [
            r"(1) \(\lambda=-1\) with \((1,4)^T\) and \(\lambda=-6\) with \((1,-1)^T\).",
            r"(2) \(\begin{bmatrix}x\\y\end{bmatrix}=c_1e^{-t}\begin{bmatrix}1\\4\end{bmatrix}+c_2e^{-6t}\begin{bmatrix}1\\-1\end{bmatrix}\).",
            r"(3) \(x(1)+y(1)=10/e\).",
        ],
        "solution": [
            r"The characteristic polynomial is \((\lambda+5)(\lambda+2)-4=(\lambda+1)(\lambda+6)\). The first row of \((A-\lambda I)\mathbf v=0\) gives \(v_2=(5+\lambda)v_1\). Taking \(v_1=1\) gives the two vectors.",
            r"Each eigenpair contributes a solution \(e^{\lambda t}\mathbf v\). Add the two with arbitrary coefficients.",
            r"At \(t=0\), solve \(c_1+c_2=3\) and \(4c_1-c_2=7\) to get \(c_1=2\) and \(c_2=1\). In \(x+y\), the \(e^{-6t}\) terms cancel, leaving \(10e^{-t}\). Evaluate at \(t=1\).",
        ],
    },
    "26500e2-f2023-8": {
        "prompt": [
            r"Let \(\mathbb P_2=\{p(t)=a+bt+ct^2\;:\; a,b,\text{ and }c\text{ are any real numbers}\}\) be the vector space consisting of polynomials with degree at most two and the zero polynomial. Consider the linear transformation:",
            r"\[T:\mathbb P_2\to\mathbb R^3\]",
            r"\[T(p(t))=\begin{bmatrix}p(-1)\\p(1)\\0\end{bmatrix}.\]",
            r"(3 points) (1) Find all the polynomials \(p(t)\) in \(\mathbb P_2\) such that \(T(p(t))=\begin{bmatrix}0\\0\\0\end{bmatrix}\).",
            r"(3 points) (2) Determine a basis for the kernel of \(T\).",
            r"(4 points) (3) Determine a basis for the range of \(T\).",
        ],
        "answer": [
            r"(1) \(p(t)=c(t^2-1)\) for any real \(c\).",
            r"(2) \(\{t^2-1\}\).",
            r"(3) \(\{(1,1,0)^T,(-1,1,0)^T\}\).",
        ],
        "solution": [
            r"Setting the output equal to zero gives \(a-b+c=0\) and \(a+b+c=0\). Subtract to get \(b=0\). Then \(a=-c\).",
            r"The resulting polynomials are all multiples of \(t^2-1\), so that polynomial alone forms a basis for the kernel.",
            r"For the range, \(T(1)=(1,1,0)^T\) and \(T(t)=(-1,1,0)^T\) are independent. The last basis polynomial gives \(T(t^2)=T(1)\), so those first two outputs span the range.",
        ],
    },
    "26500e2-f2023-9": {
        "prompt": [
            r"(4 points) (1) Find all the eigenvalues of matrix \(A=\begin{bmatrix}3&-1&0\\-1&3&0\\1&-1&2\end{bmatrix}\).",
            r"(6 points) (2) Find a basis for the eigenspace corresponding to each of the eigenvalues of matrix A.",
        ],
        "answer": [
            r"(1) \(2\) (twice) and \(4\).",
            r"(2) For \(2\), a basis is \(\{(1,1,0)^T,(0,0,1)^T\}\). For \(4\), a basis is \(\{(1,-1,1)^T\}\).",
        ],
        "solution": [
            r"Expand \(\det(A-\lambda I)\) down column 3 to get \((2-\lambda)((3-\lambda)^2-1)=(2-\lambda)^2(4-\lambda)\).",
            r"For \(\lambda=2\), every row of \((A-2I)\mathbf v=0\) gives \(x=y\) with \(z\) free. Choose \(x\) and \(z\) one at a time to get the two vectors.",
            r"For \(\lambda=4\), the first row gives \(y=-x\) and the last gives \(x-y=2z\). Thus \(z=x\), and choosing \(x=1\) gives \((1,-1,1)^T\).",
        ],
    },
    "26500e2-f2023-10": {
        "prompt": [
            r"Given that vectors \(\mathbf v_1=\begin{bmatrix}3\\-2\end{bmatrix}\) and \(\mathbf v_2=\begin{bmatrix}1\\1\end{bmatrix}\) are the eigenvectors of the matrix",
            r"\[A=\begin{bmatrix}1&3\\2&2\end{bmatrix}.\]",
            r"(2 points) (1) Find their corresponding eigenvalues \(\lambda_1\) and \(\lambda_2\).",
            r"(2 points) (2) Find a general solution to the system of differential equations",
            r"\[\begin{bmatrix}x'(t)\\y'(t)\end{bmatrix}=\begin{bmatrix}1&3\\2&2\end{bmatrix}\begin{bmatrix}x(t)\\y(t)\end{bmatrix}.\]",
            r"(6 points) (3) Let \(\begin{bmatrix}x(t)\\y(t)\end{bmatrix}\) be a particular solution to the initial value problem",
            r"\[\begin{bmatrix}x'(t)\\y'(t)\end{bmatrix}=\begin{bmatrix}1&3\\2&2\end{bmatrix}\begin{bmatrix}x(t)\\y(t)\end{bmatrix},\quad\begin{bmatrix}x(0)\\y(0)\end{bmatrix}=\begin{bmatrix}4\\-1\end{bmatrix}.\]",
            r"Find \(x(1)+y(1)\).",
        ],
        "answer": [
            r"(1) \(\lambda_1=-1\), \(\lambda_2=4\).",
            r"(2) \(\begin{bmatrix}x\\y\end{bmatrix}=c_1e^{-t}\begin{bmatrix}3\\-2\end{bmatrix}+c_2e^{4t}\begin{bmatrix}1\\1\end{bmatrix}\).",
            r"(3) \(x(1)+y(1)=e^{-1}+2e^4\).",
        ],
        "solution": [
            r"Multiply each vector by \(A\). This gives \(A\mathbf v_1=(-3,2)^T=-\mathbf v_1\) and \(A\mathbf v_2=(4,4)^T=4\mathbf v_2\). Each eigenvector contributes a solution \(e^{\lambda t}\mathbf v\).",
            r"At \(t=0\) the coefficients satisfy \(3c_1+c_2=4\) and \(-2c_1+c_2=-1\). Subtract to get \(5c_1=5\), then \(c_2=1\).",
            r"Add the two components to get \(x(t)+y(t)=(3-2)e^{-t}+(1+1)e^{4t}\). Evaluate at \(t=1\).",
        ],
    },
    "26500e2-f2024-8": {
        "prompt": [
            r"Let \(T:\mathbb P_2\longrightarrow\mathbb P_2\) be a linear transformation defined by",
            r"\[T(a_0+a_1t+a_2t^2)=a_0+(3a_0-a_1)t+(4a_1-a_2)t^2.\]",
            r"(2 points) (1) Find the image of \(p(t)=1+2t+3t^2\).",
            r"(3 points) (2) Find the pre-image of \(p(t)=1+2t+3t^2\).",
            r"(5 points) (3) Find the matrix \([T]_{\mathcal B}\) of the linear transformation \(T\) relative to the ordered standard basis \(\mathcal B=\{1,t,t^2\}\) of \(\mathbb P_2\).",
        ],
        "answer": [
            r"(1) \(1+t+5t^2\). (2) \(1+t+t^2\).",
            r"(3) \([T]_{\mathcal B}=\begin{bmatrix}1&0&0\\3&-1&0\\0&4&-1\end{bmatrix}\).",
        ],
        "solution": [
            r"For the image, substitute \((a_0,a_1,a_2)=(1,2,3)\). The coefficients are \(1\), \(3-2=1\) and \(8-3=5\).",
            r"For the pre-image, set the output coefficients equal to \(1,2,3\). Solve \(a_0=1\), \(3a_0-a_1=2\) and \(4a_1-a_2=3\) in order to get \(a_0=a_1=a_2=1\).",
            r"For the matrix, \(T(1)=1+3t\), \(T(t)=-t+4t^2\) and \(T(t^2)=-t^2\). Write their coefficient vectors as the three columns.",
        ],
    },
    "26500e2-f2024-9": {
        "prompt": [
            r"(6 points) (1) Let \(A=\begin{bmatrix}-3&-3&-1\\0&0&1\\0&-3&-4\end{bmatrix}\), find all the eigenvalues and a basis for each eigenspace.",
            r"(4 points) (2) Find an invertible matrix \(P\) and a diagonal matrix \(D\) such that",
            r"\[\begin{bmatrix}-3&-3&-1\\0&0&1\\0&-3&-4\end{bmatrix}=PDP^{-1}.\]",
        ],
        "answer": [
            r"(1) For \(\lambda=-1\), a basis is \(\{(1,-1,1)^T\}\). For \(\lambda=-3\) (twice), a basis is \(\{(1,0,0)^T,(0,-1,3)^T\}\).",
            r"(2) \(P=\begin{bmatrix}1&1&0\\-1&0&-1\\1&0&3\end{bmatrix}\) and \(D=\operatorname{diag}(-1,-3,-3)\).",
        ],
        "solution": [
            r"Expand down column 1. The characteristic polynomial is \(\det(\lambda I-A)=(\lambda+3)(\lambda^2+4\lambda+3)=(\lambda+3)^2(\lambda+1)\).",
            r"For \(\lambda=-1\), \((A+I)\mathbf v=0\) gives \(y=-z\) and \(x=z\). Set \(z=1\).",
            r"For \(\lambda=-3\), \((A+3I)\mathbf v=0\) gives \(z=-3y\) with \(x\) free. Taking \((x,y)=(1,0)\) and \((0,-1)\) gives two independent eigenvectors.",
            r"Use the three eigenvectors as columns of \(P\) and put their eigenvalues in the same order in \(D\). Then \(AP=PD\) and \(P\) is invertible.",
        ],
    },
    "26500e2-f2024-10": {
        "prompt": [
            r"Given that vectors \(\mathbf v_1=\begin{bmatrix}3\\-4\end{bmatrix}\) and \(\mathbf v_2=\begin{bmatrix}1\\2\end{bmatrix}\) are the eigenvectors of the matrix",
            r"\[A=\begin{bmatrix}3&3\\8&5\end{bmatrix}.\]",
            r"(2 points) (1) Find their corresponding eigenvalues \(\lambda_1\) and \(\lambda_2\).",
            r"(2 points) (2) Find a general solution to the system of differential equations",
            r"\[\begin{bmatrix}x'(t)\\y'(t)\end{bmatrix}=\begin{bmatrix}3&3\\8&5\end{bmatrix}\begin{bmatrix}x(t)\\y(t)\end{bmatrix}.\]",
            r"(6 points) (3) Let \(\begin{bmatrix}x(t)\\y(t)\end{bmatrix}\) be a particular solution to the initial value problem",
            r"\[\begin{bmatrix}x'(t)\\y'(t)\end{bmatrix}=\begin{bmatrix}3&3\\8&5\end{bmatrix}\begin{bmatrix}x(t)\\y(t)\end{bmatrix},\quad\begin{bmatrix}x(0)\\y(0)\end{bmatrix}=\begin{bmatrix}9\\-2\end{bmatrix}.\]",
            r"Find \(x(1)+y(1)\).",
        ],
        "answer": [
            r"(1) \(\lambda_1=-1\), \(\lambda_2=9\).",
            r"(2) \(\begin{bmatrix}x\\y\end{bmatrix}=c_1 e^{-t}\begin{bmatrix}3\\-4\end{bmatrix}+c_2 e^{9t}\begin{bmatrix}1\\2\end{bmatrix}\).",
            r"(3) \(x(1)+y(1)=-2e^{-1}+9e^9\).",
        ],
        "solution": [
            r"Multiply to get \(A\mathbf v_1=(-3,4)^T=-\mathbf v_1\) and \(A\mathbf v_2=(9,18)^T=9\mathbf v_2\). Pair each eigenvector with \(e^{\lambda t}\) to get the general solution.",
            r"At \(t=0\), solve \(3c_1+c_2=9\) and \(-4c_1+2c_2=-2\). Subtract twice the first equation from the second to get \(-10c_1=-20\), so \(c_1=2\) and \(c_2=3\).",
            r"Add the components to get \(2(3-4)e^{-t}+3(1+2)e^{9t}\) and substitute \(t=1\).",
        ],
    },
    "26500e2-s2022-8": {
        "prompt": [
            r"Let \(\mathbb P_2\) denote the vector space of all polynomials of degree at most 2 in the variable \(t\), and let \(\mathbb M_{2\times2}\) denote the vector space of all \(2\times2\) matrices. Consider a linear transformation",
            r"\[T:\mathbb P_2\to\mathbb M_{2\times2}\quad\text{given by}\quad T(p(t))=\begin{bmatrix}p(0)&p'(0)\\p(1)&p'(1)\end{bmatrix}.\]",
            r"(1) (3 points) Find \(T(at^2+bt+c)\).",
            r"(2) (3 points) Find a polynomial \(p(t)\) in \(\mathbb P_2\) such that \(T(p(t))=\begin{bmatrix}1&2\\4&4\end{bmatrix}\).",
            r"(3) (4 points) Find a basis for the range of \(T\).",
        ],
        "answer": [
            r"(1) \(\begin{bmatrix}c&b\\a+b+c&2a+b\end{bmatrix}\).",
            r"(2) \(p(t)=t^2+2t+1\).",
            r"(3) \(\left\{\begin{bmatrix}0&0\\1&2\end{bmatrix},\begin{bmatrix}0&1\\1&1\end{bmatrix},\begin{bmatrix}1&0\\1&0\end{bmatrix}\right\}\).",
        ],
        "solution": [
            r"Differentiate \(p(t)=at^2+bt+c\) to get \(p'(t)=2at+b\). Evaluating both at 0 gives the top row \((c,b)\). At 1 the bottom row is \((a+b+c,2a+b)\).",
            r"The top row fixes \(c=1\) and \(b=2\). The bottom left gives \(a+2+1=4\), so \(a=1\). The bottom right checks since \(2(1)+2=4\).",
            r"Evaluate \(T\) on \(t^2,t,1\) to get the three matrices. They span the range by linearity. If a combination vanishes, the top row forces \(b=c=0\) and the bottom left forces \(a=0\). This proves independence.",
        ],
    },
    "26500e2-s2022-9": {
        "prompt": [
            r"(6 points) (1) Find all the eigenvalues of matrix \(A=\begin{bmatrix}2&0&0\\1&5&1\\-1&-3&1\end{bmatrix}\), and find a basis for the eigenspace corresponding to each of the eigenvalues.",
            r"(4 points) (2) Find an invertible matrix \(P\) and a diagonal matrix \(D\) such that",
            r"\[\begin{bmatrix}2&0&0\\1&5&1\\-1&-3&1\end{bmatrix}=PDP^{-1}.\]",
        ],
        "answer": [
            r"(1) For \(\lambda=4\), a basis is \(\{(0,-1,1)^T\}\). For the repeated eigenvalue \(\lambda=2\), a basis is \(\{(-3,1,0)^T,\,(-1,0,1)^T\}\).",
            r"(2) \(P=\begin{bmatrix}0&-3&-1\\-1&1&0\\1&0&1\end{bmatrix}\) and \(D=\operatorname{diag}(4,2,2)\).",
        ],
        "solution": [
            r"Expanding \(\det(A-\lambda I)\) along the first row gives \((2-\lambda)[(5-\lambda)(1-\lambda)+3]=(2-\lambda)^2(4-\lambda)\).",
            r"At \(\lambda=4\), solve \(x=0\) and \(y+z=0\). Taking \(z=1\) gives \((0,-1,1)^T\).",
            r"At \(\lambda=2\), the only remaining condition is \(x+3y+z=0\). Choose \((y,z)=(1,0)\) and \((0,1)\) for two independent vectors.",
            r"Use these three vectors as columns of \(P\) with matching eigenvalues on the diagonal of \(D\). Then \(AP=PD\) and the columns of \(P\) are independent.",
        ],
    },
    "26500e2-s2022-10": {
        "prompt": [
            r"(4 points) (1) Find the eigenvalues and corresponding eigenvectors of the matrix",
            r"\[A=\begin{bmatrix}9&5\\-6&-2\end{bmatrix}.\]",
            r"(2 points) (2) Find a general solution to the system of differential equations",
            r"\[\begin{bmatrix}x'(t)\\y'(t)\end{bmatrix}=\begin{bmatrix}9&5\\-6&-2\end{bmatrix}\begin{bmatrix}x(t)\\y(t)\end{bmatrix}.\]",
            r"(4 points) (3) Let \(\begin{bmatrix}x(t)\\y(t)\end{bmatrix}\) be a particular solution to the initial value problem",
            r"\[\begin{bmatrix}x'(t)\\y'(t)\end{bmatrix}=\begin{bmatrix}9&5\\-6&-2\end{bmatrix}\begin{bmatrix}x(t)\\y(t)\end{bmatrix},\quad\begin{bmatrix}x(0)\\y(0)\end{bmatrix}=\begin{bmatrix}1\\0\end{bmatrix}.\]",
            r"Find \(x(1)+y(1)\).",
        ],
        "answer": [
            r"(1) \(\lambda=3\) with \((5,-6)^T\) and \(\lambda=4\) with \((1,-1)^T\).",
            r"(2) \(\begin{bmatrix}x\\y\end{bmatrix}=c_1e^{3t}\begin{bmatrix}5\\-6\end{bmatrix}+c_2e^{4t}\begin{bmatrix}1\\-1\end{bmatrix}\).",
            r"(3) \(x(1)+y(1)=e^3\).",
        ],
        "solution": [
            r"The characteristic polynomial is \(\lambda^2-7\lambda+12=(\lambda-3)(\lambda-4)\). The first row of \((A-\lambda I)\mathbf v=0\) gives \((9-\lambda)v_1+5v_2=0\). This gives \((5,-6)^T\) for 3 and \((1,-1)^T\) for 4.",
            r"Combine the two solutions \(e^{\lambda t}\mathbf v\). Setting \(t=0\) gives \(5c_1+c_2=1\) and \(-6c_1-c_2=0\). Hence \(c_1=-1\) and \(c_2=6\).",
            r"Add the components. The \(e^{4t}\) terms cancel and \(x(t)+y(t)=-c_1e^{3t}=e^{3t}\). At \(t=1\) this is \(e^3\).",
        ],
    },
    "26500e2-s2023-8": {
        "prompt": [
            r"Let \(\mathbb P_2\) be the vector space consisting of all polynomials of degree at most 2. Note that \(\mathbb P_2\) contains the zero polynomial. Consider the linear transformation \(T:\mathbb P_2\to\mathbb P_2\) defined by",
            r"\[T(p(t))=p(0)+p(1)t+p(2)t^2.\]",
            r"(4 points) (1) Find the image of \(p(t)=t^2-1\) under the linear transformation \(T\).",
            r"(6 points) (2) Find the matrix \([T]_{\mathcal B}\) for \(T\) relative to the ordered basis \(\mathcal B=\{1,t,t^2\}\).",
        ],
        "answer": [
            r"(1) \(-1+3t^2\).",
            r"(2) \([T]_{\mathcal B}=\begin{bmatrix}1&0&0\\1&1&1\\1&2&4\end{bmatrix}\).",
        ],
        "solution": [
            r"For \(p(t)=t^2-1\), the values at \(0,1,2\) are \(-1,0,3\). These are the constant, linear and quadratic coefficients in the output.",
            r"Apply the same rule to each basis polynomial. For \(1\) the three values are \((1,1,1)\), for \(t\) they are \((0,1,2)\) and for \(t^2\) they are \((0,1,4)\). Put each triple in its own column in basis order.",
        ],
    },
    "26500e2-s2023-9": {
        "prompt": [
            r"(6 points) (1) Find all the eigenvalues of matrix \(A=\begin{bmatrix}1&2&-1\\0&3&-1\\0&-2&2\end{bmatrix}\), and find a basis for the eigenspace corresponding to each of the eigenvalues.",
            r"(4 points) (2) Find an invertible matrix \(P\) and a diagonal matrix \(D\) such that",
            r"\[\begin{bmatrix}1&2&-1\\0&3&-1\\0&-2&2\end{bmatrix}=PDP^{-1}.\]",
        ],
        "answer": [
            r"(1) For \(\lambda=4\), a basis is \(\{(1,1,-1)^T\}\). For the repeated eigenvalue \(\lambda=1\), a basis is \(\{(1,0,0)^T,\,(0,1,2)^T\}\).",
            r"(2) \(P=\begin{bmatrix}1&1&0\\1&0&1\\-1&0&2\end{bmatrix}\) and \(D=\operatorname{diag}(4,1,1)\).",
        ],
        "solution": [
            r"Expand \(\det(A-\lambda I)\) along column 1. The result is \((1-\lambda)[(3-\lambda)(2-\lambda)-2]=(1-\lambda)^2(4-\lambda)\).",
            r"For \(\lambda=4\), the equations give \(z=-y\) and \(x=y\). Take \(y=1\). For \(\lambda=1\), only \(2y-z=0\) remains. Take \((x,y)=(1,0)\) and \((0,1)\).",
            r"Use the three independent vectors as columns of \(P\), with the corresponding eigenvalues on the diagonal of \(D\). Then \(AP=PD\).",
        ],
    },
    "26500e2-s2023-10": {
        "prompt": [
            r"(4 points) (1) Find the eigenvalues and corresponding eigenvectors of the matrix",
            r"\[A=\begin{bmatrix}-4&-5\\2&3\end{bmatrix}.\]",
            r"(2 points) (2) Find a general solution to the system of differential equations",
            r"\[\begin{bmatrix}x'(t)\\y'(t)\end{bmatrix}=\begin{bmatrix}-4&-5\\2&3\end{bmatrix}\begin{bmatrix}x(t)\\y(t)\end{bmatrix}.\]",
            r"(4 points) (3) Let \(\begin{bmatrix}x(t)\\y(t)\end{bmatrix}\) be a particular solution to the initial value problem",
            r"\[\begin{bmatrix}x'(t)\\y'(t)\end{bmatrix}=\begin{bmatrix}-4&-5\\2&3\end{bmatrix}\begin{bmatrix}x(t)\\y(t)\end{bmatrix},\quad\begin{bmatrix}x(0)\\y(0)\end{bmatrix}=\begin{bmatrix}-3\\0\end{bmatrix}.\]",
            r"Find \(x(1)+y(1)\).",
        ],
        "answer": [
            r"(1) \(\lambda=1\) with \((1,-1)^T\) and \(\lambda=-2\) with \((5,-2)^T\).",
            r"(2) \(\begin{bmatrix}x\\y\end{bmatrix}=c_1e^t\begin{bmatrix}1\\-1\end{bmatrix}+c_2e^{-2t}\begin{bmatrix}5\\-2\end{bmatrix}\).",
            r"(3) \(x(1)+y(1)=-3e^{-2}\).",
        ],
        "solution": [
            r"The characteristic polynomial is \(\lambda^2+\lambda-2=(\lambda-1)(\lambda+2)\). Solve \((-4-\lambda)v_1-5v_2=0\) for each root to get the two eigenvectors.",
            r"Multiply each eigenvector by \(e^{\lambda t}\) and combine the results. At \(t=0\), solve \(c_1+5c_2=-3\) and \(-c_1-2c_2=0\) to get \(c_1=2\), \(c_2=-1\).",
            r"The components of the first vector sum to zero and those of the second sum to 3. Thus \(x(t)+y(t)=-3e^{-2t}\).",
        ],
    },
    "26500e2-s2024-8": {
        "prompt": [
            r"Let \(\mathbb P_3\) be the vector space consisting of all polynomials of degree at most three and the zero polynomial. Consider the linear transformation:",
            r"\[T:\mathbb P_3\to\mathbb R^3\]",
            r"\[T(p(t))=\begin{bmatrix}0\\p(0)\\p(-2)\end{bmatrix}.\]",
            r"(2 points) (1) Let \(p(t)=t^3+2t^2+2t+5\), find \(T(p(t))\).",
            r"(4 points) (2) Determine a basis for the range of \(T\).",
            r"(4 points) (3) Determine a basis for the kernel of \(T\).",
        ],
        "answer": [
            r"(1) \((0,5,1)^T\).",
            r"(2) A basis is \(\{(0,0,1)^T,(0,1,1)^T\}\).",
            r"(3) A basis is \(\{t^3-4t,t^2+2t\}\).",
        ],
        "solution": [
            r"Evaluate \(p(0)=5\) and \(p(-2)=-8+8-4+5=1\).",
            r"Every output has first entry 0. The outputs \(T(-t/2)=(0,0,1)^T\) and \(T(1)=(0,1,1)^T\) are independent and span this plane.",
            r"In the kernel, \(p(0)=p(-2)=0\). Thus \(p(t)\) contains the factor \(t(t+2)\), with a remaining factor of degree at most 1. Multiplying by \(t-2\) and by \(1\) gives two independent polynomials that span the kernel.",
        ],
    },
    "26500e2-s2024-9": {
        "prompt": [
            r"Let",
            r"\[A=\begin{bmatrix}5&-3\\10&-6\end{bmatrix}.\]",
            r"(6 points) (1) Find an invertible matrix \(P\) and a diagonal matrix \(D\) such that",
            r"\[A=PDP^{-1}.\]",
            r"(4 points) (2) Find \(A^{2024}+2A^{2025}\).",
        ],
        "answer": [
            r"(1) \(P=\begin{bmatrix}3&1\\5&2\end{bmatrix}\) and \(D=\begin{bmatrix}0&0\\0&-1\end{bmatrix}\).",
            r"(2) \(A^{2024}+2A^{2025}=\begin{bmatrix}5&-3\\10&-6\end{bmatrix}\).",
        ],
        "solution": [
            r"The characteristic polynomial is \((5-\lambda)(-6-\lambda)+30=\lambda(\lambda+1)\).",
            r"For \(\lambda=0\), solve \(5x=3y\) to get \((3,5)^T\). For \(\lambda=-1\), solve \(6x=3y\) to get \((1,2)^T\). These columns give \(\det P=1\).",
            r"On the diagonal, \(0\) stays \(0\) and \((-1)^{2024}+2(-1)^{2025}=1-2=-1\). Thus \(D^{2024}+2D^{2025}=D\). Multiplying on the left by \(P\) and on the right by \(P^{-1}\) gives \(A\).",
        ],
    },
    "26500e2-s2024-10": {
        "prompt": [
            r"Given that vectors \(\mathbf v_1=\begin{bmatrix}1\\-1\end{bmatrix}\) and \(\mathbf v_2=\begin{bmatrix}2024\\-1\end{bmatrix}\) are the eigenvectors of the matrix",
            r"\[A=\begin{bmatrix}2025&2024\\-1&0\end{bmatrix}.\]",
            r"(2 points) (1) Find their corresponding eigenvalues \(\lambda_1\) and \(\lambda_2\).",
            r"(2 points) (2) Find a general solution to the system of differential equations",
            r"\[\begin{bmatrix}x'(t)\\y'(t)\end{bmatrix}=\begin{bmatrix}2025&2024\\-1&0\end{bmatrix}\begin{bmatrix}x(t)\\y(t)\end{bmatrix}.\]",
            r"(6 points) (3) Let \(\begin{bmatrix}x(t)\\y(t)\end{bmatrix}\) be a particular solution to the initial value problem",
            r"\[\begin{bmatrix}x'(t)\\y'(t)\end{bmatrix}=\begin{bmatrix}2025&2024\\-1&0\end{bmatrix}\begin{bmatrix}x(t)\\y(t)\end{bmatrix},\quad\begin{bmatrix}x(0)\\y(0)\end{bmatrix}=\begin{bmatrix}2025\\-2\end{bmatrix}.\]",
            r"Find \(x(1)+y(1)\).",
        ],
        "answer": [
            r"(1) \(\lambda_1=1\), \(\lambda_2=2024\).",
            r"(2) \(\begin{bmatrix}x\\y\end{bmatrix}=c_1e^t\begin{bmatrix}1\\-1\end{bmatrix}+c_2e^{2024t}\begin{bmatrix}2024\\-1\end{bmatrix}\).",
            r"(3) \(x(1)+y(1)=2023e^{2024}\).",
        ],
        "solution": [
            r"The second component of \(A(x,y)^T\) is \(-x\). Both given eigenvectors have \(y=-1\), so \(-x=-\lambda\) gives the eigenvalues 1 and 2024.",
            r"The two independent solutions are \(e^t\mathbf v_1\) and \(e^{2024t}\mathbf v_2\). At \(t=0\), the initial vector is \(\mathbf v_1+\mathbf v_2=(2025,-2)^T\), so both coefficients equal 1.",
            r"When the components are added, the first vector contributes zero. The second contributes \((2024-1)e^{2024t}\). Set \(t=1\).",
        ],
    },
    "26600e1-f2022-8": {
        "answer": [
            r"\(y(x)=e^{3x}+2e^{-5x}\).",
        ],
        "solution": [
            r"The characteristic equation is \(r^2+2r-15=(r-3)(r+5)=0\). The two real roots give \(y=Ae^{3x}+Be^{-5x}\).",
            r"The initial conditions give \(A+B=3\) and \(3A-5B=-7\). Subtract three times the first equation from the second to get \(-8B=-16\). Hence \(B=2\) and \(A=1\).",
        ],
    },
    "26600e1-f2022-9": {
        "answer": [
            r"\(M_y=N_x=2x-3y^2\), so the equation is exact. The implicit solution is \(x^2y-xy^3+3y^2=6\).",
        ],
        "solution": [
            r"Write the equation as \(M\,dx+N\,dy=0\). Differentiate \(M=2xy-y^3\) with respect to \(y\) and \(N=6y+x^2-3xy^2\) with respect to \(x\). Both give \(2x-3y^2\).",
            r"Integrate \(M\) in \(x\) to get \(F=x^2y-xy^3+g(y)\). Matching \(F_y=x^2-3xy^2+g'(y)\) with \(N\) gives \(g'(y)=6y\), so use \(g(y)=3y^2\).",
            r"The solution has \(F\) constant. At \((1,2)\), \(F=2-8+12=6\).",
        ],
    },
    "26600e1-f2022-10": {
        "answer": [
            r"\(y'''-2y''+4y'-8y=0\).",
        ],
        "solution": [
            r"The exponential \(e^{2x}\) gives a characteristic root \(2\). The cosine and sine of \(2x\) come from the pair \(2i,-2i\).",
            r"Multiply the factors to get \((r-2)(r^2+4)=r^3-2r^2+4r-8\). The coefficients of \(r^3,r^2,r,1\) go with \(y''',y'',y',y\) in that order.",
        ],
    },
    "26600e1-f2023-8": {
        "answer": [
            r"(a) \(r=\frac32\) or \(r=-1\).",
            r"(b) \(y(x)=C_1x^{3/2}+\dfrac{C_2}{x}\) for \(x>0\).",
        ],
        "solution": [
            r"Substitute \(y=x^r\), \(y'=rx^{r-1}\) and \(y''=r(r-1)x^{r-2}\). Each term contains \(x^r\), which is nonzero for \(x>0\).",
            r"Divide by \(x^r\) to get \(2r(r-1)+r-3=0\). Factor \(2r^2-r-3=(2r-3)(r+1)\).",
            r"The two exponents give independent solutions \(x^{3/2}\) and \(x^{-1}\). Their linear combination is the general solution.",
        ],
    },
    "26600e1-f2023-9": {
        "answer": [
            r"(a) The phase line is \(\rightarrow\;0\;\leftarrow\;3\;\rightarrow\). With \(x(0)=1\), \(\lim_{t\to\infty}x(t)=0\).",
            r"(b) \(x(t)=\dfrac{3}{1+2e^t}\).",
        ],
        "solution": [
            r"The sign of \(x(x-3)\) is positive below \(0\), negative between \(0\) and \(3\), and positive above \(3\). Starting at \(1\), the population decreases toward the stable equilibrium at \(0\).",
            r"Separate the variables and use partial fractions. This gives \(\left(-\frac1x+\frac1{x-3}\right)dx=dt\), so \(\ln\left|\frac{x-3}{x}\right|=t+C\).",
            r"On \(0<x<3\), the ratio \((x-3)/x\) is negative. At \(t=0\) it equals \(-2\), so \((x-3)/x=-2e^t\). Rearranging gives \(x(1+2e^t)=3\).",
        ],
    },
    "26600e1-f2023-10": {
        "answer": [
            r"(a) \(2x''+50x=0\), \(x(0)=0\), \(x'(0)=20\).",
            r"(b) \(x(t)=4\sin(5t)\) m. The amplitude is \(4\) m and the frequency is \(5/(2\pi)\) Hz (angular frequency \(5\) rad/s).",
        ],
        "solution": [
            r"Hooke's law gives \(k=100/2=50\) N/m. Measuring displacement from equilibrium gives \(mx''=-kx\). The mass starts at equilibrium with velocity \(20\) m/s.",
            r"Divide by \(2\) to get \(x''+25x=0\), so \(x=A\cos(5t)+B\sin(5t)\). The initial conditions give \(A=0\) and \(5B=20\).",
            r"Thus the amplitude is \(4\) m. One cycle takes \(2\pi/5\) seconds, so its frequency is \(5/(2\pi)\) cycles per second.",
        ],
    },
    "26600e1-f2024-8": {
        "answer": [
            r"\(y(t)=(1+4t)e^{-3t}\).",
        ],
        "solution": [
            r"The characteristic equation is \(r^2+6r+9=(r+3)^2=0\). The repeated root gives \(y=(A+Bt)e^{-3t}\).",
            r"At \(t=0\), \(y(0)=A=1\). Differentiate to get \(y'=(B-3A-3Bt)e^{-3t}\).",
            r"Using \(y'(0)=1\) gives \(B-3=1\), so \(B=4\).",
        ],
    },
    "26600e1-f2024-9": {
        "answer": [
            r"\(y(t)=\dfrac{1}{\sqrt{Ce^{-2t}-4}}\) on any interval where \(Ce^{-2t}>4\).",
        ],
        "solution": [
            r"Differentiate \(v=y^{-2}\) to get \(v'=-2y^{-3}y'\). Multiply \(y'-y=4y^3\) by \(-2y^{-3}\) to obtain \(v'+2v=-8\).",
            r"The integrating factor is \(e^{2t}\), so \((e^{2t}v)'=-8e^{2t}\). Integration gives \(e^{2t}v=-4e^{2t}+C\).",
            r"Divide by \(e^{2t}\) and substitute back to get \(y^{-2}=Ce^{-2t}-4\). Choose the positive square root because \(y>0\).",
        ],
    },
    "26600e1-f2024-10": {
        "answer": [
            r"(a) \(v(t)=(v_0+4.9)e^{-2t}-4.9\) m/s during ascent.",
            r"(b) \(v_0=14.7\) m/s.",
        ],
        "solution": [
            r"With upward positive, gravity and air resistance both point downward during ascent. Newton's law gives \(mv'=-mg-kv\), so \(v'=-9.8-2v\).",
            r"Rewrite as \((v+4.9)'=-2(v+4.9)\). Since \(v(0)=v_0\), we have \(v+4.9=(v_0+4.9)e^{-2t}\).",
            r"At maximum height \(v=0\). Using \(e^{-2\ln 2}=1/4\) gives \((v_0+4.9)/4=4.9\), hence \(v_0=14.7\) m/s.",
        ],
    },
    "26600e1-s2022-8": {
        "answer": [
            r"\(y'''-4y''+4y'=0\).",
        ],
        "solution": [
            r"The constant solution is \(e^{0x}\), so the characteristic polynomial needs a root at \(0\). The pair \(e^{2x}\) and \(xe^{2x}\) requires a double root at \(2\).",
            r"The three roots give \(r(r-2)^2=r^3-4r^2+4r\). Replace each power of \(r\) with the corresponding derivative of \(y\).",
        ],
    },
    "26600e1-s2022-9": {
        "answer": [
            r"(a) \(x=1\) is unstable and \(x=7\) is stable. The phase line is \(\leftarrow\;1\;\rightarrow\;7\;\leftarrow\).",
            r"(b) \(x(t)\) increases toward \(7\).",
        ],
        "solution": [
            r"Factor \(x'=8x-x^2-7=-(x-1)(x-7)\). Setting the rate to zero gives the two equilibria.",
            r"Test \(x=0,3,8\). The rates are \(-7,8,-7\), so solutions move left, right, then left. They move away from \(1\) and toward \(7\).",
            r"Starting at \(3\), the population increases and cannot cross the equilibrium at \(7\). It approaches \(7\) as \(t\to\infty\).",
        ],
    },
    "26600e1-s2022-10": {
        "answer": [
            r"\(M_y=N_x=2x-3y^2\), so the equation is exact. The implicit solution is \(x^2y-xy^3+3y^2=6\).",
        ],
        "solution": [
            r"Write the equation as \(M\,dx+N\,dy=0\). Differentiate \(M=2xy-y^3\) with respect to \(y\) and \(N=6y+x^2-3xy^2\) with respect to \(x\). Both give \(2x-3y^2\).",
            r"Integrate \(M\) in \(x\) to get \(F=x^2y-xy^3+g(y)\). Matching \(F_y=x^2-3xy^2+g'(y)\) with \(N\) gives \(g'(y)=6y\), so use \(g(y)=3y^2\).",
            r"The solution has \(F\) constant. At \((1,2)\), \(F=2-8+12=6\).",
        ],
    },
    "26600e1-s2023-8": {
        "answer": [
            r"\(\alpha=2\) and \(x^2y+5xy+\cos y=1\).",
        ],
        "solution": [
            r"For \(M\,dx+N\,dy=0\) to be exact, \(M_y=N_x\) must hold for every \(x\). Here \(\alpha x+5=2x+5\), so \(\alpha=2\).",
            r"Integrate \(2xy+5y\) in \(x\) to get \(F=x^2y+5xy+g(y)\). Comparing \(F_y\) with \(x^2+5x-\sin y\) gives \(g'(y)=-\sin y\), hence \(g(y)=\cos y\) up to a constant.",
            r"Set \(F(x,y)=F(1,0)\). The first two terms vanish at the initial point and \(\cos 0=1\).",
        ],
    },
    "26600e1-s2023-9": {
        "answer": [
            r"One independent solution is \(y_2(x)=x^{-3}\) for \(x>0\).",
        ],
        "solution": [
            r"Let \(y_2=x^5v\). Then \(y_2'=5x^4v+x^5v'\) and \(y_2''=20x^3v+10x^4v'+x^5v''\).",
            r"Substitute into \(x^2y''-xy'-15y=0\). The \(v\) terms cancel, leaving \(x^7v''+9x^6v'=0\). Divide by \(x^6\) and set \(w=v'\).",
            r"Solve \(xw'+9w=0\) to get \(w=Cx^{-9}\). Integrating gives \(v=C_1+C_2x^{-8}\). The constant term reproduces the first solution. Use \(v=x^{-8}\) to get \(y_2=x^5x^{-8}=x^{-3}\).",
        ],
    },
    "26600e1-s2023-10": {
        "answer": [
            r"\(y(x)=\dfrac{x}{\frac12-\ln x}\) on \(0<x<\sqrt e\).",
        ],
        "solution": [
            r"Divide by \(x^2\) to get \(y'=(y/x)^2+y/x\). With \(v=y/x\) we have \(y=xv\) and \(y'=v+xv'\), so \(xv'=v^2\).",
            r"Separate and integrate \(dv/v^2=dx/x\). This gives \(1/v=C-\ln x\) near \(x=1\).",
            r"Since \(v(1)=2\), \(C=1/2\). Multiply \(v\) by \(x\) to get \(y\). The denominator first vanishes to the right of \(1\) at \(x=e^{1/2}\).",
        ],
    },
    "26600e1-s2024-8": {
        "answer": [
            r"\(\alpha=2\) and \(x^2y^2+\dfrac{x^3}{3}+y^4=16\).",
        ],
        "solution": [
            r"Write the equation as \(M\,dx+N\,dy=0\). Exactness requires \(M_y=4xy\) to equal \(N_x=2\alpha xy\) for every \(x,y\), hence \(\alpha=2\).",
            r"Integrate \(M=2xy^2+x^2\) with respect to \(x\). This gives \(F=x^2y^2+x^3/3+g(y)\).",
            r"Match \(F_y=2x^2y+g'(y)\) to \(N\) to get \(g'(y)=4y^3\), so take \(g(y)=y^4\). At \((0,2)\) the value of \(F\) is \(16\), which fixes the constant.",
        ],
    },
    "26600e1-s2024-9": {
        "answer": [
            r"The ball reaches its highest point after \(5\ln 2\approx3.47\) seconds.",
        ],
        "solution": [
            r"Take upward as positive. On the way up both gravity and drag point down, so \(0.2v'=-0.2(9.8)-v/25\) with \(v(0)=49\).",
            r"Divide by the mass to get \(v'=-(v+49)/5\). The quantity \(v+49\) therefore decays exponentially from \(98\), giving \(v(t)=98e^{-t/5}-49\).",
            r"At the highest point \(v=0\). Solve \(e^{-t/5}=1/2\) to get \(t=5\ln 2\).",
        ],
    },
    "26600e1-s2024-10": {
        "answer": [
            r"Two critical points for \(h>-4\), one for \(h=-4\), and none for \(h<-4\).",
        ],
        "solution": [
            r"A critical point satisfies \((x+1)(3-x)+h=0\). Expand and complete the square to get \(4+h-(x-1)^2=0\).",
            r"For \(4+h>0\) the two roots are \(x=1\pm\sqrt{4+h}\). At \(h=-4\) they meet at \(x=1\). Below \(-4\), a real square cannot equal \(4+h\).",
        ],
    },
    "26600e2-f2022-8": {
        "answer": [
            r"One particular solution is \(y_p=2xe^{2x}(\ln x-1)\) for \(x>0\). Dropping the homogeneous term \(-2xe^{2x}\) also gives a valid answer.",
        ],
        "solution": [
            r"The characteristic polynomial is \((r-2)^2\). Take \(y_1=e^{2x}\) and \(y_2=xe^{2x}\). Their Wronskian is \(W=y_1y_2'-y_1'y_2=e^{4x}\).",
            r"With \(g=2e^{2x}/x\), variation of parameters gives \(u_1'=-y_2g/W=-2\) and \(u_2'=y_1g/W=2/x\).",
            r"Integrate to get \(u_1=-2x\) and \(u_2=2\ln x\). Constants of integration would only add homogeneous terms. Substitute into \(y_p=u_1y_1+u_2y_2\) and factor out \(2xe^{2x}\).",
        ],
    },
    "26600e2-f2022-9": {
        "prompt": [
            r"Consider the system",
            r"\[\begin{aligned}x_1'&=2x_1-13x_2\\x_2'&=x_1+8x_2.\end{aligned}\]",
            r"(a) Find the real-valued general solution.",
            r"(b) Determine the type of the phase portrait at the origin.",
        ],
        "answer": [
            r"(a) Let \(C=\cos(2t)\), \(S=\sin(2t)\) and \(\mathbf c\) be any constant vector in \(\mathbb R^2\). Then",
            r"\[\mathbf x(t)=e^{5t}\begin{bmatrix}C-\tfrac32 S&-\tfrac{13}2 S\\\tfrac12 S&C+\tfrac32 S\end{bmatrix}\mathbf c.\]",
            r"(b) The origin is an unstable spiral (a spiral source).",
        ],
        "solution": [
            r"The trace is \(10\) and the determinant is \(29\). The characteristic equation \(\lambda^2-10\lambda+29=0\) gives \(\lambda=5\pm2i\).",
            r"Write \(A=5I+B\) with \(B=\begin{bmatrix}-3&-13\\1&3\end{bmatrix}\). Multiplication gives \(B^2=-4I\). Group the even and odd powers of \(B\) in the exponential to get \(e^{Bt}=I\cos(2t)+\frac12 B\sin(2t)\).",
            r"Multiply by \(e^{5t}\) and an arbitrary constant vector. The sine and cosine give rotation and the positive real part \(5\) makes the trajectories spiral outward.",
        ],
    },
    "26600e2-f2022-10": {
        "answer": [
            r"\[e^{At}=\begin{bmatrix}2e^{3t}-e^t&2e^t-2e^{3t}\\e^{3t}-e^t&2e^t-e^{3t}\end{bmatrix}.\]",
        ],
        "solution": [
            r"For \(A=\begin{bmatrix}5&-4\\2&-1\end{bmatrix}\) the characteristic polynomial is \(\lambda^2-4\lambda+3=(\lambda-1)(\lambda-3)\).",
            r"Solving \((A-\lambda I)\mathbf v=0\) gives \((1,1)^T\) for \(1\) and \((2,1)^T\) for \(3\). Put these into \(P=\begin{bmatrix}1&2\\1&1\end{bmatrix}\), with \(P^{-1}=\begin{bmatrix}-1&2\\1&-1\end{bmatrix}\).",
            r"Multiply \(P\operatorname{diag}(e^t,e^{3t})P^{-1}\). The result is \(I\) at \(t=0\), and its derivative at zero is \(A\).",
        ],
    },
    "26600e2-f2023-8": {
        "answer": [
            r"One particular solution is \(y_p(t)=-t^2\).",
        ],
        "solution": [
            r"Divide by \(t\) to get \(y''-(1+1/t)y'+y/t=t\). With \(y_1=e^t\) and \(y_2=t+1\), the Wronskian is \(W=e^t-(t+1)e^t=-te^t\).",
            r"Variation of parameters gives \(u_1'=-y_2t/W=(t+1)e^{-t}\) and \(u_2'=y_1t/W=-1\). Take \(u_1=-(t+2)e^{-t}\) and \(u_2=-t\).",
            r"Then \(u_1y_1+u_2y_2=-(t+2)-t(t+1)=-t^2-2(t+1)\). Because \(t+1\) is a homogeneous solution, adding \(2(t+1)\) leaves the simpler particular solution \(-t^2\).",
        ],
    },
    "26600e2-f2023-9": {
        "answer": [
            r"Let \(C=\cos(3t)\) and \(S=\sin(3t)\). For any real \(c_1,c_2\),",
            r"\[\mathbf x(t)=e^{2t}\begin{bmatrix}C+S&-3S\\\tfrac23 S&C-S\end{bmatrix}\begin{bmatrix}c_1\\c_2\end{bmatrix}.\]",
        ],
        "solution": [
            r"The characteristic polynomial is \(\lambda^2-4\lambda+13=(\lambda-2)^2+9\), giving \(2\pm3i\).",
            r"Subtract the real part times \(I\) to get \(B=A-2I=\begin{bmatrix}3&-9\\2&-3\end{bmatrix}\). Squaring gives \(B^2=-9I\).",
            r"In \(e^{Bt}\) the even powers sum to \(I\cos(3t)\) and the odd powers sum to \((B/3)\sin(3t)\). Multiply by \(e^{2t}\) and a real constant vector to obtain the solution.",
        ],
    },
    "26600e2-f2023-10": {
        "answer": [
            r"\(x(t)=C_1e^{-t}+C_2e^{-2t}+\cos t+3\sin t\).",
        ],
        "solution": [
            r"The roots of \(r^2+3r+2=(r+1)(r+2)\) give \(x_h=C_1e^{-t}+C_2e^{-2t}\). Try \(x_p=A\cos t+B\sin t\).",
            r"Since \(x_p''=-x_p\), the left side becomes \((A+3B)\cos t+(B-3A)\sin t\). Matching coefficients gives \(A+3B=10\) and \(B-3A=0\).",
            r"Substitute \(B=3A\) into the first equation to get \(10A=10\). Thus \(A=1\) and \(B=3\). Add \(x_p\) to \(x_h\).",
        ],
    },
    "26600e2-f2024-8": {
        "answer": [
            r"One particular solution is \(y_p(x)=-7x^2\ln x\) for \(x>0\).",
        ],
        "solution": [
            r"For \(y_1=x^2\) and \(y_2=x^3\), compute \(W=y_1y_2'-y_1'y_2=3x^4-2x^4=x^4\).",
            r"Use the forcing \(7\) in the variation of parameters formulas. Then \(u_1'=-7y_2/W=-7/x\) and \(u_2'=7y_1/W=7/x^2\).",
            r"Integrating gives \(u_1=-7\ln x\) and \(u_2=-7/x\). Thus \(u_1y_1+u_2y_2=-7x^2\ln x-7x^2\). The term \(-7x^2\) solves the homogeneous equation, so we can drop it.",
        ],
    },
    "26600e2-f2024-9": {
        "answer": [
            r"\[\mathbf x(t)=\begin{bmatrix}3e^{2t}-2e^{-4t}\\3e^{2t}+2e^{-4t}\end{bmatrix}.\]",
        ],
        "solution": [
            r"Multiplying \(A\) by \((1,1)^T\) gives \(2(1,1)^T\). Multiplying by \((1,-1)^T\) gives \(-4(1,-1)^T\).",
            r"Each eigenvector contributes a solution \(e^{\lambda t}\mathbf v\). At \(t=0\), the coefficients satisfy \(c_1+c_2=1\) and \(c_1-c_2=5\).",
            r"Add to get \(c_1=3\), then \(c_2=-2\). Combine \(3e^{2t}(1,1)^T\) and \(-2e^{-4t}(1,-1)^T\).",
        ],
    },
    "26600e2-f2024-10": {
        "answer": [
            r"(a) \(\omega=1\) rad/s.",
            r"(b) \(x_p(t)=t\sin t\).",
        ],
        "solution": [
            r"The free equation \(x''+x=0\) has angular frequency \(1\). Resonance occurs when the driving frequency matches it.",
            r"At \(\omega=1\), both \(\cos t\) and \(\sin t\) already solve the free equation. Multiply the usual trial by \(t\) and take \(x_p=t(A\cos t+B\sin t)\).",
            r"Differentiate twice and add \(x_p\) to get \(x_p''+x_p=-2A\sin t+2B\cos t\). Matching \(2\cos t\) gives \(A=0\) and \(B=1\), leaving only \(t\sin t\).",
        ],
    },
    "26600e2-s2022-8": {
        "prompt": [
            r"Find the solution \(y(x)\) to the initial value problem",
            r"\[y''+2y'+y=8e^x,\qquad y(0)=0,\quad y'(0)=0.\]",
        ],
        "answer": [
            r"\(y(x)=2e^x-(2+4x)e^{-x}\).",
        ],
        "solution": [
            r"The characteristic equation \((r+1)^2=0\) gives \(y_h=(A+Bx)e^{-x}\). Try \(y_p=Ce^x\). Substitution gives \(4Ce^x=8e^x\), so \(C=2\).",
            r"The condition \(y(0)=0\) gives \(A+2=0\). Differentiate to get \(y'=(B-A-Bx)e^{-x}+2e^x\).",
            r"Now \(y'(0)=B-A+2=0\). With \(A=-2\) this gives \(B=-4\).",
        ],
    },
    "26600e2-s2022-9": {
        "prompt": [
            r"Suppose that the undamped and free mass-spring system with \(m=1\) and \(k=20\) is set in motion with \(x(0)=5\) and \(x'(0)=4\).",
            r"(a) Find the position function \(x(t)\).",
            r"(b) The position function \(x(t)\) can be written as \(x(t)=C\cos(\omega t-\alpha)\). What are \(C\) and \(\alpha\)?",
        ],
        "answer": [
            r"(a) \(x(t)=5\cos(2\sqrt5\,t)+\frac{2}{\sqrt5}\sin(2\sqrt5\,t)\).",
            r"(b) \(C=\sqrt{\frac{129}{5}}\) and \(\alpha=\arctan\!\frac{2}{5\sqrt5}\).",
        ],
        "solution": [
            r"The equation \(x''+20x=0\) has frequency \(\omega=\sqrt{20}=2\sqrt5\). Write \(x=A\cos(\omega t)+B\sin(\omega t)\).",
            r"From \(x(0)=A=5\) and \(x'(0)=\omega B=4\), get \(B=2/\sqrt5\).",
            r"Expand \(C\cos(\omega t-\alpha)\) to match \(C\cos\alpha=5\) and \(C\sin\alpha=2/\sqrt5\). Then \(C=\sqrt{25+4/5}\) and \(\tan\alpha=2/(5\sqrt5)\). Both coefficients are positive, so choose \(\alpha\) in the first quadrant.",
        ],
    },
    "26600e2-s2022-10": {
        "answer": [
            r"\(\mathbf x(t)=c_1e^{4t}\begin{bmatrix}1\\3\end{bmatrix}+c_2e^{4t}\begin{bmatrix}t\\3t-1\end{bmatrix}\).",
        ],
        "solution": [
            r"Subtract \(4I\) to get \(N=A-4I=\begin{bmatrix}3&-1\\9&-3\end{bmatrix}\). Solving \(N\mathbf v=0\) gives \(v_2=3v_1\). Choose \(\mathbf v=(1,3)^T\).",
            r"There is just one independent eigenvector. For a second solution solve \(N\mathbf w=\mathbf v\). The first row gives \(3w_1-w_2=1\), so take \(\mathbf w=(0,-1)^T\).",
            r"Since \(N\mathbf w=\mathbf v\) and \(N\mathbf v=0\), the two solutions are \(e^{4t}\mathbf v\) and \(e^{4t}(t\mathbf v+\mathbf w)\). Combine them with independent constants.",
        ],
    },
    "26600e2-s2023-8": {
        "answer": [
            r"\[\mathbf x(t)=e^{3t}\begin{bmatrix}1+2t&4t\\-t&1-2t\end{bmatrix}\begin{bmatrix}c_1\\c_2\end{bmatrix}.\]",
        ],
        "solution": [
            r"The characteristic polynomial is \((5-\lambda)(1-\lambda)+4=(\lambda-3)^2\). Write \(A=3I+N\) with \(N=\begin{bmatrix}2&4\\-1&-2\end{bmatrix}\).",
            r"Multiply \(N\) by itself to get the zero matrix. All terms after \(I+tN\) in the series for \(e^{tN}\) therefore vanish.",
            r"It follows that \(e^{At}=e^{3t}(I+tN)\). Multiply by any constant vector \((c_1,c_2)^T\) to get all solutions.",
        ],
    },
    "26600e2-s2023-9": {
        "answer": [
            r"\(y(x)=3\cos(4x)-\sin(4x)+2\sin(3x)\).",
        ],
        "solution": [
            r"The homogeneous roots are \(\pm4i\), giving \(y_h=C\cos(4x)+D\sin(4x)\). Try \(y_p=A\sin(3x)+B\cos(3x)\).",
            r"Since \(y_p''=-9y_p\), substitution gives \(7A\sin(3x)+7B\cos(3x)=14\sin(3x)\). Thus \(A=2\) and \(B=0\).",
            r"Apply \(y(0)=3\) to get \(C=3\). The derivative at zero is \(4D+6=2\), so \(D=-1\).",
        ],
    },
    "26600e2-s2023-10": {
        "answer": [
            r"\(y(t)=e^{-3t}(C_1+C_2t-\ln t)\) for \(t>0\).",
        ],
        "solution": [
            r"The repeated root \(-3\) gives \(y_1=e^{-3t}\) and \(y_2=te^{-3t}\). Compute \(W=y_1y_2'-y_1'y_2=e^{-6t}\).",
            r"Using \(g=e^{-3t}/t^2\), variation of parameters gives \(u_1'=-y_2g/W=-1/t\) and \(u_2'=y_1g/W=1/t^2\). Integrate to get \(u_1=-\ln t\) and \(u_2=-1/t\).",
            r"Then \(u_1y_1+u_2y_2=-e^{-3t}(\ln t+1)\). Add the homogeneous solution and absorb the extra \(-e^{-3t}\) into \(C_1e^{-3t}\).",
        ],
    },
    "26600e2-s2024-8": {
        "answer": [
            r"One particular solution is \(y_p(x)=x^2(\ln x)^2\) for \(x>0\).",
        ],
        "solution": [
            r"Using \(y_1=x^2\) and \(y_2=x^2\ln x\), compute \(W=x^2(2x\ln x+x)-2x(x^2\ln x)=x^3\).",
            r"The forcing is \(2\), so variation of parameters gives \(u_1'=-2y_2/W=-2\ln(x)/x\) and \(u_2'=2y_1/W=2/x\).",
            r"Integrate to get \(u_1=-(\ln x)^2\) and \(u_2=2\ln x\). Then \(y_p=u_1y_1+u_2y_2=-x^2(\ln x)^2+2x^2(\ln x)^2=x^2(\ln x)^2\).",
            r"To check, \(y_p'=2x[(\ln x)^2+\ln x]\) and \(y_p''=2(\ln x)^2+6\ln x+2\). Substitution cancels both log terms and leaves \(2\).",
        ],
    },
    "26600e2-s2024-9": {
        "prompt": [
            r"Consider the linear system \(\mathbf x'=A\mathbf x\), where \(A=\begin{bmatrix}-5&1\\4&-2\end{bmatrix}\).",
            r"(a) Find two linearly independent solutions of the system.",
            r"(b) Use the solutions found in part (a) to calculate the exponential matrix \(e^{At}\).",
        ],
        "answer": [
            r"(a) \(e^{-t}(1,4)^T\) and \(e^{-6t}(1,-1)^T\).",
            r"(b) Let \(a=e^{-t}\) and \(b=e^{-6t}\). Then",
            r"\[e^{At}=\frac15\begin{bmatrix}a+4b&a-b\\4a-4b&4a+b\end{bmatrix}.\]",
        ],
        "solution": [
            r"The characteristic polynomial is \(\lambda^2+7\lambda+6=(\lambda+1)(\lambda+6)\). In the first row of \(A\mathbf v=\lambda\mathbf v\), \(v_2=(5+\lambda)v_1\). Set \(v_1=1\) to get the two eigenvectors.",
            r"Combine the two solutions as columns of \(\Phi(t)=\begin{bmatrix}e^{-t}&e^{-6t}\\4e^{-t}&-e^{-6t}\end{bmatrix}\). The determinant at \(t=0\) is \(-5\), so the solutions are independent.",
            r"The exponential must equal \(I\) at \(t=0\). Multiply \(\Phi(t)\) on the right by \(\Phi(0)^{-1}=\frac15\begin{bmatrix}1&1\\4&-1\end{bmatrix}\) to get \(e^{At}\).",
        ],
    },
    "26600e2-s2024-10": {
        "prompt": [
            r"Consider the first-order system",
            r"\[x'=y,\quad y'=3x\qquad\text{with}\qquad x(0)=4,\quad y(0)=2\sqrt3.\]",
            r"Find the solution and show that its trajectory is a branch of a hyperbola. (Hint: Calculate \(x^2-y^2/3\) along the solution.)",
        ],
        "answer": [
            r"\(x(t)=3e^{\sqrt3\,t}+e^{-\sqrt3\,t}\).",
            r"\(y(t)=\sqrt3(3e^{\sqrt3\,t}-e^{-\sqrt3\,t})\).",
            r"The trajectory is the right branch of \(x^2-y^2/3=12\).",
        ],
        "solution": [
            r"Differentiate \(x'=y\) to get \(x''=3x\). Thus \(x=Ae^{\sqrt3\,t}+Be^{-\sqrt3\,t}\) and \(y=x'\).",
            r"At \(t=0\), \(A+B=4\) and \(\sqrt3(A-B)=2\sqrt3\). This gives \(A=3\) and \(B=1\).",
            r"Along a solution, \(\frac{d}{dt}(x^2-y^2/3)=2xy-\frac23 y(3x)=0\). Its constant value is \(4^2-(2\sqrt3)^2/3=12\).",
            r"Both terms of \(x(t)\) are positive, and \(y(t)\) ranges from \(-\infty\) to \(\infty\). This traces the entire right branch.",
        ],
    },
}
