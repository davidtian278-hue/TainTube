(function () {
  const units = [
    ["Linear Systems & Transformations", [
      ["1.1", "systems", "Systems of Linear Equations",
        "A solution satisfies every equation at once. In two variables, you can picture the equations as lines that cross, stay parallel, or lie on top of each other.",
        "For x + y = 3 and x − y = 1, adding the equations gives 2x = 4. Substituting x = 2 into either original equation gives y = 1."],
      ["1.2", "row-reduction", "Row Reduction & Echelon Form",
        "Row operations simplify a system while keeping its solutions. Pivot columns tell you which variables are determined by the equations.",
        "A row like [0  0 | 1] says 0 = 1, so the system has no solution. A column without a pivot on the coefficient side gives a free variable if the system is consistent."],
      ["1.3", "vector-equations", "Vector Equations & Span",
        "A linear combination adds scaled vectors. Their span is the set of all vectors you can reach this way.",
        "With (1, 0) and (1, 2), you can reach (3, 4) by taking one copy of the first vector and two of the second."],
      ["1.4", "matrix-equation", "The Matrix Equation Ax = b",
        "The product Ax is a linear combination of the columns of A. The entries of x tell you how much of each column to use.",
        "Ax = b is solvable exactly when b is in the span of the columns of A. Row-reduce the augmented matrix to find the coefficients."],
      ["1.5", "solution-sets", "Solution Sets of Linear Systems",
        "If Ax = b has a particular solution, every other solution differs from it by a vector that satisfies Ax = 0.",
        "For x + y = 3, one solution is (3, 0). Add t(−1, 1) to get the full solution set."],
      ["1.7", "independence", "Linear Independence",
        "A set is independent when the only way to combine its vectors to get zero is to give them all zero coefficients.",
        "The vectors (1, 2) and (2, 4) are dependent because the second is twice the first."],
      ["1.8", "linear-transformations", "Linear Transformations",
        "A linear transformation preserves vector addition and scalar multiplication. Once you know what it does to the basis vectors, you know what it does to every vector.",
        "The map T(x, y) = (2x, y − x) is linear. A nonzero translation sends zero to a different point and fails the linearity check."],
      ["1.9", "transformation-matrix", "The Matrix of a Linear Transformation",
        "The columns of the standard matrix are the images of the standard basis vectors, in order.",
        "If T(1, 0) = (2, −1) and T(0, 1) = (0, 1), use (2, −1) and (0, 1) as the first and second columns."]
    ]],
    ["Matrix Algebra, Subspaces & Rank", [
      ["2.1", "matrix-operations", "Matrix Operations",
        "Each entry of AB comes from a row of A dotted with a column of B. The order matters because AB applies B first and then A.",
        "Transposing a product reverses the order: (AB)ᵀ = BᵀAᵀ."],
      ["2.2", "matrix-inverse", "Matrix Inverses",
        "An inverse undoes a square matrix. To find it by row reduction, start with [A | I] and try to reduce the left block to I.",
        "If you get [I | B], the right block is A⁻¹. If the left block cannot become I, then A has no inverse."],
      ["2.3", "invertibility", "The Invertible Matrix Theorem",
        "For a square matrix, having an inverse, having a pivot in every column, and having only the zero solution to Ax = 0 are equivalent.",
        "A zero determinant also means the matrix is singular. At least one direction gets collapsed by the transformation."],
      ["2.8", "rn-subspaces", "Subspaces of ℝⁿ",
        "A subspace contains zero and is closed under addition and scalar multiplication. Any span of vectors is a subspace.",
        "The plane x + y + z = 0 is a subspace of ℝ³. The plane x + y + z = 1 is shifted away from zero."],
      ["2.9", "dimension-rank", "Dimension, Rank & Nullity",
        "The rank is the dimension of the column space. The nullity is the dimension of the null space. Their sum is the number of columns.",
        "A matrix with five columns and three pivots has rank 3 and nullity 2."]
    ]],
    ["Determinants", [
      ["3.1", "determinants", "Computing Determinants",
        "For a 2×2 matrix, the determinant is ad − bc. For a larger matrix, you can expand along a row or column using cofactors.",
        "Choose a row or column with several zeros to keep a cofactor expansion short."],
      ["3.2", "determinant-properties", "Properties of Determinants",
        "Swapping two rows flips the determinant’s sign. Scaling a row scales the determinant, and adding a multiple of one row to another leaves it unchanged.",
        "For a triangular matrix, multiply the diagonal entries. When you reach a triangular matrix by elimination, keep track of any row swaps or scalings."],
      ["3.3", "cramer-volume", "Cramer’s Rule, Area & Volume",
        "The absolute determinant is the factor by which a square matrix scales area or volume. Cramer’s rule solves Ax = b using determinant ratios when A is invertible.",
        "To find xᵢ with Cramer’s rule, replace column i of A with b, take that determinant, and divide by det(A)."]
    ]],
    ["Vector Spaces & Bases", [
      ["4.1", "vector-spaces", "Vector Spaces & Subspaces",
        "Vectors can be polynomials, functions, or matrices as long as their addition and scalar multiplication satisfy the vector space rules.",
        "Polynomials of degree at most two form a vector space because adding or scaling them never produces a term above degree two."],
      ["4.2", "null-column-spaces", "Null Spaces, Column Spaces & Linear Maps",
        "The null space contains all inputs sent to zero. The column space contains every output the matrix can produce.",
        "Find a null-space basis from the free variables in Ax = 0. For a column-space basis, use the pivot columns of the original matrix."],
      ["4.3", "bases", "Independent Sets & Bases",
        "A basis spans the space and is linearly independent. Every vector in the space has exactly one set of coordinates in that basis.",
        "The polynomials 1, t, and t² form a basis for polynomials of degree at most two."],
      ["4.5", "vector-space-dimension", "Dimension of a Vector Space",
        "Dimension is the number of vectors in a basis. Different bases for the same finite-dimensional space have the same number of vectors.",
        "Polynomials of degree at most two have dimension 3. The three coefficients give the coordinates of each polynomial."]
    ]],
    ["Eigenvalues & Differential Equations", [
      ["5.1", "eigenvalues", "Eigenvalues & Eigenvectors",
        "An eigenvector is a nonzero vector that a matrix scales without changing its line of action. It satisfies Av = λv.",
        "A diagonal matrix with diagonal entries 2 and 3 stretches the two coordinate axes by 2 and 3, so the standard basis vectors are eigenvectors."],
      ["5.2", "characteristic-equation", "The Characteristic Equation",
        "The equation Av = λv has a nonzero solution when A − λI is singular. Solve det(A − λI) = 0 to find the eigenvalues.",
        "For a triangular matrix, the eigenvalues are its diagonal entries because the determinant is the product of the diagonal terms."],
      ["5.3", "diagonalization", "Diagonalization",
        "A square matrix can be written as A = PDP⁻¹ when it has a basis of eigenvectors. P holds those eigenvectors and D holds their eigenvalues in the same order.",
        "To compute Aⁿ, use PDⁿP⁻¹. Raising a diagonal matrix to a power means raising each diagonal entry to that power."],
      ["5.4", "eigenvectors-and-bases", "Eigenvectors & Linear Transformations",
        "A transformation can look different in different bases. In an eigenvector basis, its matrix is diagonal because each basis vector is simply scaled.",
        "The same transformation keeps its eigenvalues when you change bases, even though its matrix entries can change."],
      ["Appendix B", "complex-numbers", "Complex Numbers",
        "A complex number has the form a + bi, where i² = −1. Its conjugate is a − bi, and multiplying the two gives a² + b².",
        "Conjugates help with division. Multiplying the numerator and denominator of 1/(1 + i) by 1 − i gives (1 − i)/2."],
      ["5.5", "complex-eigenvalues", "Complex Eigenvalues",
        "For a real matrix, nonreal eigenvalues come in conjugate pairs. The real and imaginary parts of a complex eigenvector can help describe the corresponding real motion.",
        "A pure rotation by 90° in ℝ² has eigenvalues i and −i. No nonzero real vector stays on its original line."],
      ["5.7", "linear-ode-systems", "Applications to Differential Equations",
        "For x′ = Ax, an eigenpair (λ, v) gives the solution e^(λt)v. Add independent solutions to match the starting vector.",
        "With independent eigenvectors, terms with negative real parts decay, and terms with positive real parts grow."]
    ]],
    ["Orthogonality & Least Squares", [
      ["6.1", "orthogonality", "Dot Products, Length & Orthogonality",
        "The dot product gives a way to measure length and angle. Two vectors are orthogonal when their dot product is zero.",
        "The vectors (1, 1) and (1, −1) are orthogonal because 1 − 1 = 0."],
      ["6.2", "orthogonal-sets", "Orthogonal & Orthonormal Sets",
        "An orthogonal set has perpendicular vectors. It is orthonormal when each vector also has length one.",
        "For an orthonormal basis, take the dot product with each basis vector to get the corresponding coordinate."],
      ["6.3", "projections", "Orthogonal Projections",
        "A projection finds the closest vector in a subspace. The difference between the original vector and its projection is perpendicular to that subspace.",
        "To project u onto a line spanned by nonzero v, scale v by (u · v)/(v · v)."],
      ["6.4", "gram-schmidt", "Gram–Schmidt",
        "Gram–Schmidt turns an independent set into an orthogonal set with the same span. At each step, subtract the parts along the vectors you already built.",
        "Starting from (1, 0) and (1, 2), subtract (1, 0) from the second vector to get (0, 2). Normalize to get an orthonormal basis."],
      ["6.5", "least-squares", "Least Squares",
        "When Ax = b has no exact solution, least squares finds the x that makes Ax as close as possible to b. The residual is perpendicular to the column space of A.",
        "The normal equations are AᵀAx = Aᵀb. If A has independent columns, they determine one least-squares solution."],
      ["6.7", "inner-product-spaces", "Inner Product Spaces",
        "An inner product generalizes the dot product. It lets you define length and orthogonality for objects such as functions and polynomials.",
        "For real functions on [−1, 1], use the integral of f(t)g(t) as an inner product. The functions 1 and t are orthogonal under this choice."]
    ]],
    ["Symmetric Matrices", [
      ["7.1", "symmetric-diagonalization", "Diagonalizing Symmetric Matrices",
        "A real symmetric matrix has an orthonormal basis of eigenvectors. It can be written as A = QDQᵀ with those eigenvectors as columns of Q.",
        "Eigenvectors belonging to different eigenvalues are orthogonal. For repeated eigenvalues, choose an orthonormal basis within each eigenspace."]
    ]]
  ];

  for (const [unit, topics] of units) {
    for (const [section, id, title, summary, example] of topics) {
      window.ConceptFramework.register({
        id: "linalg-" + id, title, subject: "Linear Algebra", topic: unit, section,
        category: "mathematics", status: "notes", summary, notes: [example]
      });
    }
  }
})();
