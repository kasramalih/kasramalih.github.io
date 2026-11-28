---
layout: post
title: Trajectory planning with successive convexification
author: Kasra Malihi
permalink: /blog/robust-spaceship-docking/
description: How successive convexification turns a nonlinear trajectory planning problem into convex subproblems. A free-time spaceship maneuver illustrates the derivation, from equations of motion to a validated trajectory.
lede: How do you choose a control signal and an arrival time when the equations of motion and obstacle constraints are nonlinear? A planar spaceship gives us a concrete problem to derive and solve.
reading_time: Main article 18–22 minutes on a first reading or 9–12 minutes if familiar with SCvx. Optional appendix adds about 12–16 or 6–8 minutes, respectively.
math: true
cover: /assets/blog/robust-spaceship-docking/flight-preview.webp
cover_video: /assets/blog/robust-spaceship-docking/config-4/Evaluation-config-4-public-Visualisation-figure1-Animation.mp4
cover_width: 1200
cover_height: 800
cover_alt: A frame from the planar spaceship flight simulation.
---

<h2 id="trajectory-planning-problem" data-toc-label="1. The planning problem">1. The trajectory planning problem</h2>

Given an initial state, a goal region, and a model of how a system moves, find a trajectory that reaches the goal at minimum cost while satisfying the model and the constraints along the way. The unknowns are functions: the state <var>z</var>(<var>t</var>) and control <var>u</var>(<var>t</var>). When arrival time is free, the duration <var>p</var> is a decision variable too.

At absolute start time <var>t</var><sub>s</sub>, the planning interval is [<var>t</var><sub>s</sub>, <var>t</var><sub>s</sub> + <var>p</var>]. Let ℬ(<var>z</var>) be the space occupied by the vehicle and 𝒪<sub>i</sub>(<var>t</var>) the space occupied by obstacle <var>i</var>. The free-time problem is

~~~math
\begin{aligned}
\min_{z(\cdot),\,u(\cdot),\,p}\quad &J_{\mathrm{physical}}[z,u,p]\\
\text{subject to}\quad
&\dot z(t)=f(z(t),u(t)),\qquad z(t_s)=z_{\mathrm{measured}},\\
&z(t_s+p)\in\mathcal G,\\
&z(t)\in\mathcal X(t),\qquad u(t)\in\mathcal U,\\
&\mathcal B(z(t))\cap\mathcal O_i(t)=\varnothing \quad \text{for all }i,t,\\
&0<p\le T_{\mathrm{deadline}}-t_s .
\end{aligned}
~~~

The sets 𝒳 and 𝒰 bound the state and input throughout the maneuver. The goal set 𝒢 constrains the state at arrival. For a planar spaceship, choosing one control sequence also chooses how the ship rotates, how much fuel it consumes, and when it passes each moving obstacle. This is the instance we will use to work through the method.

<h2 id="how-scvx-works" data-toc-label="2. How SCvx works">2. How successive convexification works</h2>

**Successive convexification (SCvx)** starts with a guess for the entire trajectory, its inputs, and its duration. Around that reference, approximate the nonlinear dynamics and obstacle constraints and solve a convex problem for a new trajectory. A **trust region** limits how far the proposal can move from the reference in one step.

To decide whether to keep the proposal, integrate its controls through the original dynamics and compare the measured improvement with the improvement the convex model predicted. An accepted trajectory becomes the next reference. A rejected proposal leaves the reference in place and the next solve uses a smaller trust region.

<figure class="post-figure wide-figure">
  <a href="/assets/blog/robust-spaceship-docking/scp-iteration.webp"><img src="/assets/blog/robust-spaceship-docking/scp-iteration.webp" width="1180" height="534" alt="A reference trajectory enters a convex subproblem. Its solution is tested, and a trust-region update feeds the next iteration." loading="lazy"></a>
  <figcaption>The inner solver sees one convex program with fixed coefficients. The outer iteration chooses where to compute those coefficients next. <a href="https://arxiv.org/pdf/2106.09125v1#page=24">Malyuta et al., Fig. 11.</a></figcaption>
</figure>

<figure id="scvx-trajectory-iterates" class="post-figure reading-figure">
  <a href="/assets/blog/robust-spaceship-docking/scvx-trajectory-iterates.webp"><img src="/assets/blog/robust-spaceship-docking/scvx-trajectory-iterates.webp" width="1422" height="1050" alt="Two plan views of a quadrotor trajectory. On the left, the initial path crosses two circular obstacles and successive paths bend around them. On the right, the final path is colored by speed." loading="lazy"></a>
  <figcaption>Each string of points on the left is a different proposal for the <em>whole flight</em>. Follow the initial crosses through the obstacles, then the black dots around them. The right panel shows the converged trajectory with acceleration vectors in red. <a href="https://arxiv.org/pdf/2106.09125v1#page=51">Malyuta et al., Fig. 23(a), SCvx panel.</a></figcaption>
</figure>

<h2 id="spaceship-model" data-toc-label="3. Spaceship dynamics">3. Deriving the spaceship dynamics</h2>

For this example, the function <var>f</var> in the planning problem describes a planar rigid body with steerable thrust. We need the same model twice. Its derivatives define a convex step, and its nonlinear flow tells us how well that step predicts the motion.

<h3 id="state-input-frames">3.1 State, input, and frames</h3>

The state has eight components and the control has two:

~~~math
z=[x,y,\psi,v_x,v_y,\omega,\delta,m]^\top,
\qquad u=[F_t,u_\delta]^\top.
~~~

The position <var>r</var> = (<var>x</var>, <var>y</var>) is measured in the world frame. The velocity <var>v</var> = (<var>v</var><sub>x</sub>, <var>v</var><sub>y</sub>) is expressed in axes attached to the ship. The heading ψ rotates those axes into the world frame, and ω is the angular velocity. The remaining states are the thrust angle δ relative to the body and the current mass <var>m</var>. The controls are signed thrust <var>F</var><sub>t</sub> and steering rate <var>u</var><sub>δ</sub>. In particular, position evolves according to

~~~math
\dot r=R(\psi)v,\qquad
R(\psi)=\begin{bmatrix}
\cos\psi&-\sin\psi\\
\sin\psi&\cos\psi
\end{bmatrix}.
~~~

<h3 id="rotating-frame">3.2 Translational dynamics in a rotating frame</h3>

The thrust vector in body coordinates is <var>f</var><sub>B</sub> = <var>F</var><sub>t</sub>(cos δ, sin δ)<sup>⊤</sup>. Newton’s law applies to the world velocity <var>Rv</var>. When we differentiate it, both the velocity components and their axes change. Using the quarter-turn matrix <var>J</var> gives

~~~math
J=\begin{bmatrix}0&-1\\1&0\end{bmatrix},\qquad
\dot R=R\omega J,\qquad
m\frac{d}{dt}(Rv)=mR(\dot v+\omega Jv)=Rf_B.
~~~

Multiplying by the inverse rotation yields the body-frame acceleration:

~~~math
\dot v=\frac{f_B}{m}-\omega Jv,\qquad
\begin{aligned}
\dot v_x&=(F_t/m)\cos\delta+\omega v_y,\\
\dot v_y&=(F_t/m)\sin\delta-\omega v_x.
\end{aligned}
~~~

A quick sign check is to imagine the ship coasting as its body rotates counterclockwise. A world-fixed velocity initially along the body’s positive <var>x</var>-axis acquires a negative body <var>y</var>-component. The term −ω<var>v</var><sub>x</sub> gives exactly that change.

<h3 id="rotation-steering-fuel">3.3 Rotation, steering, and fuel</h3>

The thrust acts at (−<var>l</var><sub>r</sub>, 0) relative to the center of mass. Its lateral component therefore produces a clockwise moment for positive thrust and positive δ. With yaw inertia <var>I</var><sub>z</sub> and fuel coefficient <var>C</var><sub>T</sub>,

~~~math
\tau_z=-l_rF_t\sin\delta,\qquad
\dot\omega=\frac{\tau_z}{I_z},\qquad
\dot\psi=\omega,\qquad \dot\delta=u_\delta,\qquad \dot m=-C_T|F_t|.
~~~

The absolute value accounts for fuel consumed in either thrust direction.

<h3 id="nominal-dynamics">3.4 The complete nominal physical-time model</h3>

Stack the derivatives in the same order as the state. The optimizer differentiates this model to propose a trajectory and integrates it to check that trajectory.

<div class="post-scene" id="spaceship-dynamics" markdown="1">

~~~math
\dot z=f(z,u)=
\begin{bmatrix}
v_x\cos\psi-v_y\sin\psi\\
v_x\sin\psi+v_y\cos\psi\\
\omega\\
(F_t/m)\cos\delta+\omega v_y\\
(F_t/m)\sin\delta-\omega v_x\\
-(l_r/I_z)F_t\sin\delta\\
u_\delta\\
-C_T|F_t|
\end{bmatrix}.
~~~

<figure class="post-figure">
  <a href="/assets/blog/robust-spaceship-docking/steerable-thruster.webp"><img src="/assets/blog/robust-spaceship-docking/steerable-thruster.webp" width="790" height="772" alt="Planar spaceship with body axes, heading, and a thrust vector applied behind its center of mass." loading="lazy"></a>
  <figcaption>The heading ψ fixes the orientation of the body axes. The angle δ fixes the thrust direction within those axes.</figcaption>
</figure>

</div>

<h2 id="successful-trajectory" data-toc-label="4. Goals, cost, and free time">4. Defining a successful trajectory</h2>

With the equations of motion in hand, we can specify which trajectories are admissible, how to compare their costs, and how to represent an unknown arrival time on a fixed grid.

<h3 id="terminal-region">4.1 Terminal conditions and physical bounds</h3>

What qualifies as arriving? Let the subscript <var>f</var> denote the state at <var>t</var><sub>s</sub> + <var>p</var>, and <var>g</var> denote the requested goal. **All three** of the following conditions must hold at the same instant:

~~~math
\begin{aligned}
\|r_f-r_g\|_2 &< \epsilon_r,\\
|\operatorname{wrap}(\psi_f-\psi_g)| &< \epsilon_\psi,\\
\|v_f-v_g\|_2 &< \epsilon_v .
\end{aligned}
~~~

These are a position disk, an angular interval, and a velocity disk. The velocity comparison uses the body-frame components defined in [§3.1](#state-input-frames). Wrapping returns the shortest signed angular difference, so headings just either side of ±π are close. Within a convex solve we choose the equivalent heading ψ<sub>g</sub> + 2π<var>j</var> nearest the reference and impose an ordinary interval around it. The optimizer uses closed bounds slightly inside all three strict tolerances. Call this smaller set 𝒢<sub>reserved</sub>. An endpoint on its boundary still leaves room for numerical error.

Simple limits such as <var>m</var> ≥ <var>m</var><sub>dry</sub> and thrust bounds can go directly into the solver. For the example, the mission also starts and ends with zero commands.

<h3 id="physical-objective">4.2 The physical objective</h3>

The physical cost trades flight duration against mean absolute thrust and path length. Using <var>K</var> position samples and approximating path length by the chords joining them gives

~~~math
J_{\mathrm{physical}}
=w_Tp+\frac{w_F}{p}\int_{t_s}^{t_s+p}|F_t(t)|\,dt
+w_L\sum_{k=0}^{K-2}\|r_{k+1}-r_k\|_2 .
~~~

<h3 id="normalized-time">4.3 Normalizing the time interval</h3>

Define a new clock τ that always runs from zero to one. A prime denotes differentiation with respect to τ, while a dot denotes differentiation with respect to physical time:

~~~math
t=t_s+p\tau,\qquad z'(\tau)=p\,f(z(\tau),u(\tau))=:g(z,u,p).
~~~

Use <var>K</var> nodes at τ<sub>k</sub> = <var>k</var>/(<var>K</var>−1), including both endpoints. The optimizer can now lengthen the maneuver while keeping the same decision-vector size. The physical times of the interior nodes move with <var>p</var>.

<h3 id="mean-thrust-fuel">4.4 Mean thrust and total fuel</h3>

Substitute <var>dt</var> = <var>p dτ</var> into the objective and the mass equation:

~~~math
\begin{aligned}
\frac{1}{p}\int_{t_s}^{t_s+p}|F_t(t)|\,dt
 &=\int_0^1|F_t(\tau)|\,d\tau,\\
m(t_s)-m(t_s+p)&=C_Tp\int_0^1|F_t(\tau)|\,d\tau .
\end{aligned}
~~~

Two flights with the same thrust profile on the normalized grid pay the same mean-thrust cost. If one lasts twice as long, it burns twice as much fuel. This cancellation is what lets the mean-thrust term enter the convex subproblem directly, using trapezoidal weights on the fixed grid. [Appendix D](#free-time-quadrature) works through a thrust reversal, where this quadrature differs from the fuel integral.

The endpoint disks, heading interval on the chosen branch, and simple bounds are convex. The equations of motion contain products, rotations, and inverse mass. Collision avoidance introduces another difficulty: two positions on opposite sides of an obstacle can both be safe while their midpoint lies inside it. SCvx retains the convex constraints and builds local approximations for these two sources of nonconvexity.

<h2 id="convex-subproblem" data-toc-label="5. The convex subproblem">5. Building one convex subproblem</h2>

Fix a reference trajectory for this iteration. The aim is to express the next set of states, controls, and duration as the variables of one convex program.

<h3 id="initial-reference">5.1 Choosing the initial reference</h3>

Start with a geometric route from the measured position to the goal. Sample it at the <var>K</var> nodes and assign a reference duration, velocities, and inputs. This first guess can have a dynamics mismatch: its controls may fail to carry the system between successive guessed states. What the route supplies immediately is a side on which to pass each obstacle. Routes on opposite sides can lead to different local solutions. [Appendix C](#reference-authority) shows how the choice of initial thrust also affects which turns the linearized model can see.

<figure class="post-figure reading-figure">
  <a href="/assets/blog/robust-spaceship-docking/quadrotor-trajectory.webp"><img src="/assets/blog/robust-spaceship-docking/quadrotor-trajectory.webp" width="894" height="590" alt="The straight green initial guess intersects obstacles. The optimized red trajectory bends around them, with blue thrust vectors along it." loading="lazy"></a>
  <figcaption>Initial guess, optimized states, and thrust vectors in the trajectory example of Mao et al. The solver can move the reference and change the inputs together. <a href="https://arxiv.org/pdf/1804.06539v2#page=27">Mao et al., Fig. 2.</a></figcaption>
</figure>

<h3 id="linearized-dynamics" data-toc-label="5.2 Linearizing the dynamics">5.2 Linearizing the dynamics in state, input, and duration</h3>

The local model needs three sensitivities. The first two describe changes in state and input. The third describes how much extra motion occurs over a normalized interval if the maneuver lasts longer:

~~~math
A=\frac{\partial g}{\partial z}=p f_z,\qquad
B=\frac{\partial g}{\partial u}=p f_u,\qquad
F_p=\frac{\partial g}{\partial p}=f(z,u).
~~~

Here <var>F</var><sub>p</sub> is a Jacobian column and <var>F</var><sub>t</sub> is thrust. For explicitly time-dependent dynamics, differentiating <var>p f</var>(<var>t</var><sub>s</sub>+<var>p</var>τ, <var>z</var>, <var>u</var>) gives <var>F</var><sub>p</sub> = <var>f</var> + <var>p</var>τ <var>f</var><sub>t</sub>. The ship’s nominal dynamics are autonomous. Its moving obstacles have an absolute-time dependence that we will use in [§5.4](#obstacle-halfspaces).

Write a bar over the current reference. At each normalized time, evaluate <var>A</var>, <var>B</var>, and <var>F</var><sub>p</sub> at that reference and expand:

~~~math
\begin{aligned}
g(z,u,p)\;\approx\;&g(\bar z,\bar u,\bar p)
 + A(z-\bar z)+B(u-\bar u)+F_p(p-\bar p),\\
z'\;\approx\;&Az+Bu+F_p\,p+r_d,\\
r_d={}&g(\bar z,\bar u,\bar p)-A\bar z-B\bar u-F_p\bar p .
\end{aligned}
~~~

The offset <var>r</var><sub>d</sub> makes the affine model reproduce the reference derivative exactly. The coefficients vary along the reference even though the original equations have no explicit time dependence.

Two entries show what information the linearization carries. These are physical-time derivatives. Multiplication by the reference duration converts them to entries of <var>A</var>:

~~~math
\frac{\partial\dot v_x}{\partial m}=-\frac{F_t}{m^2}\cos\delta,\qquad
\frac{\partial\dot v_y}{\partial\delta}=\frac{F_t}{m}\cos\delta .
~~~

At fixed thrust, a change in mass changes the acceleration magnitude, while a change in δ rotates the applied force.

Away from zero thrust, the fuel row has derivative ∂ṁ/∂<var>F</var><sub>t</sub> = −<var>C</var><sub>T</sub> sign(<var>F</var><sub>t</sub>). At zero the absolute value has a kink. The implementation takes sign(0) = 0 for the local model and uses the exact absolute value during nonlinear integration. The full state and input Jacobians appear in [Appendix A](#analytical-jacobians).

<h3 id="first-order-hold">5.3 Discretizing with first-order hold</h3>

The solver chooses controls at the nodes. Between adjacent nodes, use a **first-order hold** (FOH), which interpolates both endpoint controls. With Δτ = 1/(<var>K</var>−1),

~~~math
s=\frac{\tau-\tau_k}{\Delta\tau},\qquad
u(\tau)=(1-s)u_k+s u_{k+1}.
~~~

Starting at each reference node, propagate the nonlinear reference and integrate the linearized dynamics along it. The resulting endpoint map is affine in the variables of the convex program:

~~~math
z_{k+1}=A_k^d z_k+B_k^-u_k+B_k^+u_{k+1}+F_k^d p+r_k^d .
~~~

The two input matrices account for the different times at which the left and right controls exert their influence. [Appendix B](#hold-matrices) derives their integrals. Evaluating this affine map at the reference should reproduce the nonlinear propagation **from that node** to integration accuracy. The next guessed node can still lie elsewhere.

<div class="post-figure-pair">
<figure class="post-figure">
    <a href="/assets/blog/robust-spaceship-docking/flow-consistency.webp"><img src="/assets/blog/robust-spaceship-docking/flow-consistency.webp" width="609" height="643" alt="A nonlinear flow and its local discrete model agree at the propagated endpoint, which differs from the next reference node." loading="lazy"></a>
    <figcaption>At the reference, the affine and nonlinear updates should reach the same endpoint to integration accuracy. The next guessed state can still lie elsewhere. <a href="https://arxiv.org/pdf/2106.09125v1#page=34">Malyuta et al., Fig. 14.</a></figcaption>
  </figure>
<figure class="post-figure">
    <a href="/assets/blog/robust-spaceship-docking/shooting-defects.webp"><img src="/assets/blog/robust-spaceship-docking/shooting-defects.webp" width="980" height="615" alt="Each curve starts at a proposed node. An arrow marks the difference between its propagated endpoint and the following node." loading="lazy"></a>
    <figcaption>Restarting integration at each node exposes the interval-by-interval mismatch, called the <em>shooting defect</em>. These gaps enter the acceptance test below. <a href="https://arxiv.org/pdf/2106.09125v1#page=34">Malyuta et al., Fig. 15.</a></figcaption>
  </figure>
</div>

<h3 id="obstacle-halfspaces">5.4 Avoiding static and moving obstacles</h3>

Let <var>R</var> be an obstacle’s radius inflated by the required vehicle clearance. For constant world velocity <var>v</var><sub>o</sub> and center <var>c</var><sub>0</sub> at absolute time zero, the center at node <var>k</var> is

~~~math
c_k(p)=c_0+v_o(t_s+\tau_k p),\qquad \|r_k-c_k(p)\|_2\ge R .
~~~

At nonzero reference separation, form the outward unit normal below. The projection of any vector onto a unit normal is at most its length. Requiring that projection to exceed <var>R</var> therefore gives a safe halfspace at the node:

~~~math
n_k=\frac{\bar r_k-c_k(\bar p)}{\|\bar r_k-c_k(\bar p)\|_2},\qquad
n_k^\top r_k\ge R+n_k^\top(c_0+v_o t_s)+\tau_k(n_k^\top v_o)p .
~~~

During one solve the normal is fixed. The final coefficient tells the solver how a change in flight duration moves the obstacle along that normal. Setting <var>v</var><sub>o</sub> = 0 recovers a static obstacle.

One can also linearize squared separation, as in the figure below. Write <var>d</var><sub>k</sub> = <var>r</var><sub>k</sub> − <var>c</var><sub>k</sub>(<var>p</var>) in this construction. For the residual <var>s</var><sub>k</sub> = <var>R</var>² − ‖<var>d</var><sub>k</sub>‖², the position, input, and duration derivatives are

~~~math
C_{r,k}=-2\bar d_k^\top,\qquad D_k=0,\qquad
G_k=2\tau_k\bar d_k^\top v_o .
~~~

At the first node, τ<sub>0</sub> = 0 and the duration derivative vanishes. Changing a future arrival time leaves the obstacle’s current position fixed.

<figure class="post-figure wide-figure">
  <a href="/assets/blog/robust-spaceship-docking/obstacle-halfspace.webp"><img src="/assets/blog/robust-spaceship-docking/obstacle-halfspace.webp" width="1400" height="590" alt="The exterior of a circular obstacle and a conservative affine halfspace obtained by linearizing the squared-distance constraint." loading="lazy"></a>
  <figcaption>Linearizing <var>R</var>² − ‖<var>d</var>‖² gives a safe halfspace whose boundary can leave a gap to the circle. The unit-normal construction above places the boundary tangent to the circle.</figcaption>
</figure>

<h3 id="vehicle-footprint">5.5 Accounting for the vehicle footprint</h3>

The same separating-plane idea works for a polygon. A body-frame vertex <var>q</var><sub>j</sub> has world position <var>w</var><sub>j</sub> = <var>r</var> + <var>R</var>(ψ)<var>q</var><sub>j</sub>. Rotating in place can move that vertex toward an obstacle even while the center stays still. Linearizing its position about the reference heading gives

~~~math
w_j(z)\approx r+R(\bar\psi)q_j+
R(\bar\psi)Jq_j\,(\psi-\bar\psi).
~~~

For a chosen normal, require every linearized vertex to lie beyond the obstacle’s farthest projection plus a clearance margin. For a convex polygon, the vertices determine its entire projection. The approximation here comes from linearizing the rotation. The final check uses the rotated vertices themselves. [Appendix F](#geometry-repair) applies the construction to a dock opening and derives the additional constraint for a between-node encounter.

<h3 id="virtual-controls">5.6 Virtual controls, penalties, and trust regions</h3>

Suppose the first reference is so rough that its linearized dynamics cannot connect the endpoints inside the trust region. A **virtual control** ν<sub>k</sub> allows a temporary error in the interval update. A nonnegative slack σ<sub>i,k</sub> allows a temporary violation of an obstacle halfspace. Both enter the objective with penalty weight λ. An artificial control of appreciable size is a measurable discrepancy to remove before executing the trajectory.

<figure id="scvx-artificial-infeasibility" class="post-figure reading-figure">
  <a href="/assets/blog/robust-spaceship-docking/scvx-artificial-infeasibility.webp"><img src="/assets/blog/robust-spaceship-docking/scvx-artificial-infeasibility.webp" width="1392" height="1224" alt="The blue parabola meets the green equality at the black square. Inside the red trust region, the dash-dotted blue linearization never meets the green line." loading="lazy"></a>
  <figcaption>The black square solves the original problem. Replace the blue curve with its linearization and no point inside the red trust region satisfies both equalities. This artificial infeasibility motivates allowing a penalized error in a local dynamics constraint. <a href="https://arxiv.org/pdf/2106.09125v1#page=32">Malyuta et al., Fig. 13.</a></figcaption>
</figure>

Position, mass, thrust, and seconds have different units. Use diagonal scale matrices <var>S</var><sub>z</sub> and <var>S</var><sub>u</sub> and a duration scale <var>s</var><sub>p</sub> so that one trust radius η has a meaningful interpretation:

~~~math
\|S_z^{-1}(z_k-\bar z_k)\|_\infty\le\eta,\qquad
\|S_u^{-1}(u_k-\bar u_k)\|_\infty\le\eta,\qquad
|p-\bar p|/s_p\le\eta .
~~~

<h3 id="assembled-subproblem">5.7 The assembled convex program</h3>

Stack the nodes as <var>q</var> = (<var>Z</var>, <var>U</var>, <var>p</var>). Write ℓ<sub>i,k</sub> ≤ 0 for an affine obstacle inequality, with its sign chosen so positive values mean violation. Using the fixed-grid objective from [§4](#successful-trajectory), a single convex solve is

~~~math
\begin{aligned}
\min_{q,\nu,\sigma}\quad
&\underbrace{J_{\mathrm{physical}}(q)
+\lambda\sum_k\|S_z^{-1}\nu_k\|_1
+\lambda\sum_{i,k}\sigma_{i,k}}_{L_\lambda(q,\nu,\sigma)}\\
\text{subject to}\quad
&z_0=z_{\mathrm{measured}},\qquad z_{K-1}\in\mathcal G_{\mathrm{reserved}},\\
&z_{k+1}=A_k^d z_k+B_k^-u_k+B_k^+u_{k+1}+F_k^d p+r_k^d+\nu_k,\\
&z_k\in\mathcal X_k,\quad u_k\in\mathcal U,\quad u_0=u_{K-1}=0,\\
&\ell_{i,k}(z_k,p)\le\sigma_{i,k},\quad \sigma_{i,k}\ge0,\\
&p_{\min}\le p\le T_{\mathrm{deadline}}-t_s,\quad \text{trust bounds from Section 5.6}.
\end{aligned}
~~~

Here the endpoint commands apply to the original mission, and <var>p</var><sub>min</sub> is a positive duration bound. The position and velocity goal disks remain exact convex constraints. Only the dynamics coefficients and local path inequalities need rebuilding when the reference moves.

<h2 id="acceptance-validation" data-toc-label="6. Acceptance and validation">6. Accepting and validating a trajectory</h2>

The convex solver has proposed a trajectory. Two integrations answer different questions. The first measures the quality of the local approximation over each interval. The second checks the motion obtained by executing the entire control sequence.

<h3 id="acceptance-test" data-toc-label="6.1 The acceptance test">6.1 Comparing predicted and actual improvement</h3>

Denote the convex solution by a star. Integrate the original dynamics over each interval under its proposed FOH inputs, writing φ<sub>k</sub> for the resulting flow. Measure the endpoint mismatch <var>d</var><sub>k</sub> and each original path residual <var>s</var><sub>i,k</sub>, using the same samples, margins, and units as the local model:

~~~math
\begin{aligned}
d_k &= z_{k+1}-\phi_k(z_k,u_k,u_{k+1},p),\\
J_\lambda(q)&=J_{\mathrm{physical}}(q)+\lambda\sum_k\|S_z^{-1}d_k\|_1
+\lambda\sum_{i,k}[s_{i,k}(q)]_+,\qquad [a]_+=\max(a,0).
\end{aligned}
~~~

When the predicted reduction Δ<var>L</var> is positive and numerically significant, compare it with the actual reduction Δ<var>J</var>:

~~~math
\Delta J=J_\lambda(\bar q)-J_\lambda(q^*),\qquad
\Delta L=J_\lambda(\bar q)-L_\lambda(q^*,\nu^*,\sigma^*),\qquad
\rho=\frac{\Delta J}{\Delta L}.
~~~

<figure id="scvx-trust-region-update" class="post-figure">
  <a href="/assets/blog/robust-spaceship-docking/scvx-trust-region-update.webp"><img src="/assets/blog/robust-spaceship-docking/scvx-trust-region-update.webp" width="1748" height="396" alt="Four ranges of the merit ratio, from left to right: reject and shrink, accept and shrink, accept and retain the radius, and accept and grow." loading="lazy"></a>
  <figcaption>Read the four cases from low to high ρ. Cases 2 and 3 both accept the candidate. Case 2 also shrinks the radius η because the model overpredicted the improvement. The paper uses <var>x</var> for the state denoted <var>z</var> here. <a href="https://arxiv.org/pdf/2106.09125v1#page=35">Malyuta et al., Fig. 16.</a></figcaption>
</figure>

For example, a predicted drop of 10 and a measured drop of 2 gives ρ = 0.2. The candidate helped, but the local model overstated the gain. The spaceship planner accepts such a step and shrinks the next trust region. A negative ratio rejects the step. A ratio close to one supports accepting the candidate and expanding the radius. If the predicted reduction is negligible, check the update, defects, and original constraint violations against stopping tolerances before declaring convergence. [Appendix E](#penalty-and-acceptance) gives the numerical tests and the rule for retaining a validated trajectory.

<h3 id="nonlinear-rollout">6.2 Validating the uninterrupted rollout</h3>

The last check is one uninterrupted integration of the chosen controls from the measured initial state. Restarting at each node measured local defects. An uninterrupted rollout reveals how those errors accumulate and whether the terminal conditions in [§4.1](#terminal-region) still hold. Check physical bounds and obstacle clearance along the intervals as well. If an encounter occurs between two safe nodes, add a constraint at that interior time and solve again. The resolution of these checks determines what the numerical validation can establish. For the steering angle, the FOH model also gives an [exact check over each interval](#steering-extrema).

<h2 id="moving-obstacles-example" data-toc-label="7. Example flight"><span id="example--configuration-4" aria-hidden="true"></span>7. Example · Planning with moving obstacles and an environmental disturbance</h2>

SCvx plans the route and arrival time using the predicted obstacle positions. During execution, an external acceleration pushes the ship away from its nominal trajectory for a short interval. The controller tracks the plan using the measured state, while the obstacles continue to move. The [tracking law](#tracking-held-inputs) and [replanning policy](#disturbance-recovery) are derived in the appendix.

<figure class="post-figure">
  <video controls playsinline preload="metadata" width="1200" height="800" aria-label="Spaceship flight among moving obstacles under an external disturbance"><source src="/assets/blog/robust-spaceship-docking/config-4/Evaluation-config-4-public-Visualisation-figure1-Animation.mp4" type="video/mp4"></video>
  <figcaption>Simulated flight along the SCvx trajectory under an environmental disturbance. <a href="/assets/blog/robust-spaceship-docking/config-4/Evaluation-config-4-public-Visualisation-figure1-Animation.mp4">Open the MP4.</a></figcaption>
</figure>

<h2 id="appendix">Appendix</h2>

<h3 id="analytical-jacobians">A. Analytical dynamics Jacobians</h3>

For the nominal model in [§3.4](#nominal-dynamics), write <var>c</var><sub>θ</sub> = cos θ and <var>s</var><sub>θ</sub> = sin θ. Let <var>a</var> = <var>F</var><sub>t</sub>/<var>m</var> and κ = <var>l</var><sub>r</sub>/<var>I</var><sub>z</sub>. The rows and columns of the physical-time state Jacobian follow the state order (<var>x</var>, <var>y</var>, ψ, <var>v</var><sub>x</sub>, <var>v</var><sub>y</sub>, ω, δ, <var>m</var>).

~~~math
A_c=\frac{\partial f}{\partial z}=
\begin{bmatrix}
0&0&-v_x s_\psi-v_y c_\psi&c_\psi&-s_\psi&0&0&0\\
0&0& v_x c_\psi-v_y s_\psi&s_\psi& c_\psi&0&0&0\\
0&0&0&0&0&1&0&0\\
0&0&0&0&\omega&v_y&-a s_\delta&-a c_\delta/m\\
0&0&0&-\omega&0&-v_x&a c_\delta&-a s_\delta/m\\
0&0&0&0&0&0&-\kappa F_t c_\delta&0\\
0&0&0&0&0&0&0&0\\
0&0&0&0&0&0&0&0
\end{bmatrix}.
~~~

The input columns correspond to signed thrust and steering rate. At zero thrust the local model uses sign(0) = 0 for the fuel row.

~~~math
B_c=\frac{\partial f}{\partial u}=
\begin{bmatrix}
0&0\\
0&0\\
0&0\\
c_\delta/m&0\\
s_\delta/m&0\\
-\kappa s_\delta&0\\
0&1\\
-C_T\operatorname{sign}(F_t)&0
\end{bmatrix}.
~~~

At a reference point, multiply both Jacobians by the reference duration to obtain <var>A</var> and <var>B</var> for normalized time. The duration column <var>F</var><sub>p</sub> is the physical-time vector field evaluated at that same point.

To check a column of <var>A</var>, perturb one state component in the normalized dynamics while holding the input and duration fixed. For the <var>i</var>-th coordinate vector,

~~~math
A_{:,i}\approx\frac{g(z+\epsilon e_i,u,p)-g(z-\epsilon e_i,u,p)}{2\epsilon}.
~~~

Choose a perturbation relative to the scale of that state. A test at nonzero heading, thrust, and steering exercises terms that vanish at the all-zero reference. When checking the input derivative, keep both thrust perturbations on the same side of zero to test the smooth branch of the fuel law.

<h3 id="hold-matrices">B. Computing the first-order-hold matrices</h3>

To recover the coefficients in [§5.3](#first-order-hold), start the state-transition matrix at the left node and integrate Φ′ = <var>A</var>Φ with Φ(τ<sub>k</sub>) = <var>I</var>. Multiplying the affine differential equation by Φ<sup>−1</sup> gives a derivative of Φ<sup>−1</sup><var>z</var>. Integrating that derivative and multiplying by the endpoint transition gives

~~~math
\begin{aligned}
A_k^d &= \Phi(\tau_{k+1}),\\
B_k^- &= A_k^d\int_{\tau_k}^{\tau_{k+1}}\Phi(\xi)^{-1}B(\xi)(1-s(\xi))\,d\xi,\\
B_k^+ &= A_k^d\int_{\tau_k}^{\tau_{k+1}}\Phi(\xi)^{-1}B(\xi)s(\xi)\,d\xi,\\
F_k^d &= A_k^d\int_{\tau_k}^{\tau_{k+1}}\Phi(\xi)^{-1}F_p(\xi)\,d\xi,\\
r_k^d &= A_k^d\int_{\tau_k}^{\tau_{k+1}}\Phi(\xi)^{-1}r_d(\xi)\,d\xi .
\end{aligned}
~~~

A useful check is to substitute the two reference controls, reference state, and reference duration into the endpoint map. Its output should match one interval of nonlinear integration to solver accuracy. This checks the time scaling, the affine offset, and both FOH weights together.

A separate derivative check perturbs only the right endpoint control and integrates the nonlinear FOH flow again. The change in the interval endpoint should agree to first order with <var>B</var><sub>k</sub><sup>+</sup> times that perturbation. A left-endpoint Euler update would predict zero response to that control. Using it in the convex model while using FOH in the acceptance test would mix a discretization error into the predicted improvement.

<h3 id="reference-authority" data-toc-label="C. Route and thrust initialization">C. Choosing a route and a thrust seed</h3>

On a straight reference with zero thrust and zero nozzle angle, which variable can the first convex step use to turn the ship? The yaw equation from §3 gives

~~~math
\frac{\partial\dot\omega}{\partial F_t}
=-\frac{l_r}{I_z}\sin\delta,\qquad
\frac{\partial\dot\omega}{\partial\delta}
=-\frac{l_r}{I_z}F_t\cos\delta .
~~~

The same lateral thrust component supplies both sideways acceleration and yaw torque, so the two cannot be prescribed independently. Both yaw derivatives vanish at the zero-thrust, zero-angle reference. The ship can still turn by steering and firing together, but their product first appears at second order. A small thrust seed exposes a first-order steering effect wherever the seed is nonzero. The default initial guess adds 0.3 sin(2πτ) N to the thrust profile, with zero thrust at both mission endpoints. The optimizer can change every interior value. A bound on steering rate also means that the nozzle needs time to reach the angle that produces the desired torque.

Geometry supplies a different part of the guess. The planner samples a direct path or a detour around inflated obstacles, using arc length to distribute the nodes. A visibility graph supplies alternatives when a straight segment is blocked. For a dock with outward heading ψ<sub>g</sub>, one seed puts a staging point at <var>r</var><sub>g</sub> + <var>d</var>(cos ψ<sub>g</sub>, sin ψ<sub>g</sub>) and finishes the turn there. The ship can then move inward with its heading still pointing outward. The staging point guides the initial linearizations. Only the endpoint and clearance constraints bind the optimized maneuver.

<h3 id="free-time-quadrature" data-toc-label="D. Free time and thrust quadrature">D. What free time and thrust quadrature change</h3>

Suppose a fixed-duration trajectory is feasible at <var>p</var>₀. Allowing a range of durations that contains <var>p</var>₀ preserves that candidate, so the best attainable value of the same physical objective can only improve or stay equal. That statement concerns the **cost**. With a price on time, mean thrust, and distance, an optimizer may choose a longer flight that needs less effort. A local solve can also stay on a different side of a moving obstacle when its duration seed changes.

There is a second distinction inside the effort term. On a physical interval of length <var>h</var>, let thrust ramp from −<var>a</var> to +<var>b</var>, with <var>a</var>, <var>b</var> positive. Splitting at the zero crossing gives two triangles. The convex objective uses the trapezoid formed by the endpoint magnitudes.

~~~math
\int_0^h |F_t(t)|\,dt
=\frac{h(a^2+b^2)}{2(a+b)},\qquad
\frac h2\bigl(|F_t(0)|+|F_t(h)|\bigr)
-\int_0^h|F_t(t)|\,dt=\frac{hab}{a+b}.
~~~

A one-second ramp from −1 N to +1 N thus contributes 0.5 N·s to the fuel integral and 1 N·s before normalization in the trapezoidal effort cost. When thrust keeps the same sign, the two agree. The planner evaluates both merit functions with the same trapezoidal weights, while the mass dynamics integrate the absolute value along the FOH ramp.

<h3 id="penalty-and-acceptance" data-toc-label="E. Penalties, scaling, and stopping">E. Exact penalties, scaling, and the acceptance decision</h3>

Once the dynamics and separating planes are affine, the convex program still contains absolute values and Euclidean norms. To see the form presented to a conic solver, introduce an upper bound <var>a</var><sub>k</sub> for absolute thrust and <var>b</var><sub>k</sub> for the length of a path segment.

~~~math
-a_k\le F_{t,k}\le a_k,\qquad
\|r_{k+1}-r_k\|_2\le b_k .
~~~

With positive objective weights, minimizing the weighted sum of these upper bounds makes them tight. The thrust bounds are linear inequalities. The path-length inequality is a second-order cone, as are the position and velocity goal disks. This explains how the solver can keep the original convex costs and goal regions intact while using local models for dynamics and obstacle clearance.

Why charge an absolute penalty for a dynamics defect? Consider minimizing −<var>x</var> subject to <var>x</var> = 0. The relaxed cost −<var>x</var> + λ|<var>x</var>| has its unique minimum at zero for every λ > 1. With a squared penalty, −<var>x</var> + λ<var>x</var>² instead has its minimum at 1/(2λ). The first penalty can recover the constrained solution at a finite weight. For a nonlinear trajectory problem, the required weight depends on local regularity, constraint multipliers, and the units of the residuals.

In the spaceship solver, virtual controls are divided componentwise by the state scales, and clearance violations are measured in meters. The initial trust radius is η = 1. A duration scale of 2 s then allows a change of up to 2 s in one proposal. The penalty starts at λ = 100 and can grow tenfold up to 10⁵ when feasibility stalls. During a feasibility-only recovery phase all remaining objective terms share λ, so increasing it would only multiply the objective by a constant. The measured initial state, the terminal region, and actuator limits remain hard constraints.

One parameterized CVXPY problem holds the 50-node grid. Each iteration updates its dynamics matrices, obstacle planes, reference, and trust radius, then warm-starts the convex solve. The nonlinear and predicted merits use the same physical cost, residual scales, samples, and current penalty. This matters even for something as small as adding a clearance sample. The reference merit must be evaluated with that sample too, or the ratio compares two different problems.

When Δ<var>L</var> ≤ 10⁻⁸ max(1, |<var>J</var><sub>λ</sub>(<var>q̄</var>)|), the implementation skips the division. It can accept a numerically consistent candidate whose nonlinear merit is no worse within that tolerance. Otherwise it can strengthen the feasibility penalty or end the attempt. Eligibility for dense validation requires scaled virtual controls and local defects below 10⁻⁴, a scaled full-rollout mismatch below 10⁻³, and summed positive path residuals below 10⁻⁶. Among trajectories that pass validation, it retains the one with the lowest **physical** cost. This gives a well-defined trajectory to return if the next refinement exhausts the time budget.

These checks establish what the computed candidate satisfied. Convergence rates require a separate argument. Mao et al. analyze a specific SCvx algorithm, and Luo et al. revisit its proof under stricter assumptions. Transferring a rate to a solver with adaptive collision samples, changing penalties, and a finite iteration budget would require verifying those assumptions for this implementation. [Original analysis](https://arxiv.org/abs/1804.06539) · [Revised convergence proof](https://arxiv.org/abs/2403.00733)

<h3 id="geometry-repair" data-toc-label="F. Footprints and intersample repair">F. Dock footprints and collisions between nodes</h3>

Taking the convex hull of a U-shaped dock fills its opening. The planner keeps three convex components, the base and its two arms. For one component 𝒪, choose a unit normal <var>n</var> toward the reference ship. Its support <var>h</var><sub>𝒪</sub>(<var>n</var>) is the farthest extent of that component along <var>n</var>. With the linearized world vertex from [§5.5](#vehicle-footprint), impose

~~~math
h_{\mathcal O}(n)=\max_{o\in\mathcal O}n^\top o,\qquad
n^\top w_j^{\mathrm{lin}}(z_k)\ge
h_{\mathcal O}(n)+d_{\mathrm{margin}}-\sigma_k
\quad\text{for every vertex }j .
~~~

Each component gets its own plane and slack at each node. Checking all vertices covers the projection of the whole polygon at that pose. Rotation between nodes and the linearization in heading both matter, so the planner propagates the nonlinear motion and checks the oriented footprints and their swept geometry. For a moving circle there is another edge case. If a future reference node coincides with its predicted center, the outward normal in §5.4 is undefined. Any unit vector still supplies a lower bound on the norm. The planner prefers a direction perpendicular to the neighboring relative motion to give the next solve a side to try.

If the rollout reveals a close encounter at fraction <var>s</var><sub>e</sub> of interval <var>k</var>, integrate the dynamics and sensitivities only up to that point. The added constraint uses the affine state and the obstacle’s **absolute** time there.

~~~math
\begin{aligned}
z_e &\approx A_e z_k+B_e^-u_k+B_e^+u_{k+1}+F_ep+r_e,\\
t_e &= t_s+p(\tau_k+s_e\Delta\tau).
\end{aligned}
~~~

At a halfway encounter the FOH input has reached only (<var>u</var><sub>k</sub> + <var>u</var><sub>k+1</sub>)/2. Compressing the whole ramp into the partial integration would change the input and its sensitivities. The solver reserves 12 rows for such repairs, updates the affected rows, and validates the new trajectory again. The collision check has the resolution of its numerical sweep. The steering bound below admits a stronger check.

<h3 id="steering-extrema" data-toc-label="G. Steering limits between nodes">G. Enforcing a steering limit over an entire interval</h3>

The nozzle rate is affine under FOH, so its angle is quadratic. Let <var>h</var> = <var>p</var>/(<var>K</var>−1), <var>a</var> = <var>u</var><sub>δ,k</sub> and <var>b</var> = <var>u</var><sub>δ,k+1</sub>. At fractional time <var>s</var> in the interval,

~~~math
\delta(s)=\delta_k+h\!\left(as+\tfrac12(b-a)s^2\right),\qquad
s^*=-\frac{a}{b-a}\quad (b\ne a).
~~~

For <var>h</var> = 2 s, δ<sub>k</sub> = 0, and rates +1 and −1 rad/s, both endpoint angles are zero. Halfway through, the angle reaches 0.5 rad. To validate a candidate, integrate its rates starting from the measured angle, then test both endpoints and any stationary point strictly inside each interval.

The convex solver can also anticipate that interior maximum. Write either angle margin, δ(<var>s</var>) − δ<sub>min</sub> or δ<sub>max</sub> − δ(<var>s</var>), as <var>q</var>(<var>s</var>) = <var>q</var>₀ + <var>q</var>₁<var>s</var> + <var>q</var>₂<var>s</var>². A quadratic is nonnegative throughout [0,1] exactly when it can be written as a positive semidefinite quadratic form plus μ<var>s</var>(1−<var>s</var>) for some μ ≥ 0. Matching coefficients gives a second-order cone constraint.

~~~math
\begin{aligned}
q(s)&=\begin{bmatrix}1&s\end{bmatrix}Q
\begin{bmatrix}1\\s\end{bmatrix}+\mu s(1-s),\qquad
Q=\begin{bmatrix}
q_0&(q_1-\mu)/2\\(q_1-\mu)/2&q_2+\mu
\end{bmatrix},\\
Q\succeq0 &\iff
\left\|\begin{bmatrix}q_1-\mu\\ q_2+\mu-q_0\end{bmatrix}\right\|_2
\le q_2+\mu+q_0 .
\end{aligned}
~~~

Free duration introduces products <var>p u</var><sub>δ</sub> into the coefficients. Each convex step uses the first-order expression <var>p̄ u</var><sub>δ</sub> + <var>p ū</var><sub>δ</sub> − <var>p̄ ū</var><sub>δ</sub>. The cone enforces both bounds exactly for that local polynomial. The independent extremum test uses the proposed duration and rates themselves.

<h3 id="tracking-held-inputs" data-toc-label="H. Held commands and feedback">H. Executing an FOH plan with held commands</h3>

The simulator asks for one command every <var>h</var><sub>c</sub> = 0.1 s and holds it constant. For feedforward, the tracker uses the interval average of the planned thrust and steering rate. If a hold crosses a planning knot, it splits the integral there. Trapezoidal integration is exact on each affine segment of the **signed input**.

~~~math
u_{\mathrm{ff}}(t)=\frac{1}{h_c}\int_t^{t+h_c}u_{\mathrm{FOH}}(s)\,ds .
~~~

Averaging preserves the command integral, but the ship can rotate while thrust is applied. Feedback uses the original nonlinear FOH rollout as the reference. Let <var>e</var><sub>k</sub> be measured minus reference state for the first seven components. Mass still enters the dynamics. The tracker wraps the heading error to the shortest signed angle and uses the ordinary difference for the mechanically bounded nozzle angle.

To compute a finite-horizon tracking gain, freeze the physical-time Jacobians over one command interval of length <var>h</var><sub>k</sub>. Use the first seven state rows and columns from Appendix A and the first seven rows of the input Jacobian. The matrix exponential gives the local held-input dynamics. A backward Riccati recursion with state and input weights <var>Q</var> and <var>R</var> then gives the correction.

~~~math
\begin{aligned}
\exp\!\left(h_k\begin{bmatrix}A_c&B_c\\0&0\end{bmatrix}\right)
 &=\begin{bmatrix}A_{d,k}&B_{d,k}\\0&I\end{bmatrix},\\
K_k &=(h_kR+B_{d,k}^{\top}P_{k+1}B_{d,k})^{-1}B_{d,k}^{\top}P_{k+1}A_{d,k},\\
M_k &= A_{d,k}-B_{d,k}K_k,\\
P_k &= h_k Q+K_k^\top(h_kR)K_k+M_k^\top P_{k+1}M_k .
\end{aligned}
~~~

The implementation starts the recursion at <var>P</var><sub>N</sub> = 5<var>Q</var> and computes the gains when it installs a plan. At execution time it clips the correction −<var>K</var><sub>k</sub><var>e</var><sub>k</sub>, adds it to feedforward, and limits the command using the remaining fuel and the nozzle travel available over the hold.

<h3 id="disturbance-recovery" data-toc-label="I. Disturbances and replanning">I. Replanning after a disturbance</h3>

In the flight example, an acceleration acts over a finite time window. A world-frame linear acceleration <var>a</var><sub>W</sub> enters the body-frame velocity equation through the inverse rotation. An angular acceleration α enters the yaw equation directly.

~~~math
\dot v=\frac{f_B}{m}-\omega Jv+R(\psi)^\top a_W,\qquad
\dot\omega=-\frac{l_r}{I_z}F_t\sin\delta+\alpha .
~~~

The planner uses nominal dynamics. When tracking error grows, predicted clearance is lost, or the current plan approaches its end, the agent can request a new trajectory. Its clearance prediction starts from the measurement and applies the same bounded feedback commands that the simulator will receive. The new planning clock starts at the current simulation time <var>t</var><sub>s</sub>. Asteroids retain their original clock, and the available duration shrinks to the time left before the mission deadline. Solver budgets use elapsed wall time.

Two boundary details change on a replan. First, the remaining suffix of a valid plan supplies a warm start. Its first state is replaced by the measurement, and the optimizer may change the first bounded command immediately. Second, a disturbance can push the measured velocity outside its nominal box. Imposing that box and the measured initial state simultaneously would make the new problem infeasible at the first node. This example allows a temporary velocity envelope. Its initial bounds ℓ₀ and <var>h</var>₀ accommodate the measured speed as the body rotates. The optimizer and rollout use the same contraction back to the nominal limits.

~~~math
\begin{aligned}
\gamma(\tau)&=\max(1-4\tau,0),\\
\ell(\tau)&=v_{\min}+\gamma(\tau)(\ell_0-v_{\min}),\\
h(\tau)&=v_{\max}+\gamma(\tau)(h_0-v_{\max}).
\end{aligned}
~~~

If a complete trajectory cannot be found within budget, a six-second, 20-node fallback uses the same dynamics and clearance checks. It puts a cost on distance to a nearby route target, requires a near-rest endpoint, and checks a further second of coasting. This buys time to request a new full plan. If replanning fails, a separate command filter predicts a finite set of braking, steering, and coasting policies. Its choice is based on clearance over the prediction horizon. Motion beyond that horizon and future disturbances still require new observations.

<h2 id="references">References</h2>

<ul class="post-references">
  <li>Yuanqi Mao, Michael Szmuk, Xiangru Xu, and Behçet Açıkmeşe. <a href="https://arxiv.org/abs/1804.06539"><cite>Successive Convexification: A Superlinearly Convergent Algorithm for Non-convex Optimal Control Problems.</cite></a></li>
  <li>Danylo Malyuta et al. <a href="https://arxiv.org/abs/2106.09125"><cite>Convex Optimization for Trajectory Generation.</cite></a></li>
  <li>Dayou Luo, Purnanand Elango, and Behçet Açıkmeşe. <a href="https://arxiv.org/abs/2403.00733"><cite>Remarks on “Successive Convexification: A Superlinearly Convergent Algorithm for Non-convex Optimal Control Problems”.</cite></a></li>
</ul>
