import ast
import operator
import random
from decimal import Decimal, InvalidOperation

from app import models
from app.models.enums import GradingMode, MatchingSide

_BIN_OPS = {
    ast.Add: operator.add,
    ast.Sub: operator.sub,
    ast.Mult: operator.mul,
    ast.Div: operator.truediv,
    ast.FloorDiv: operator.floordiv,
    ast.Mod: operator.mod,
    ast.Pow: operator.pow,
}

_UNARY_OPS = {
    ast.UAdd: operator.pos,
    ast.USub: operator.neg,
}


def evaluate_formula(formula: str, params: dict[str, int | float]) -> Decimal:
    """Безопасно вычисляет арифметическую формулу без eval()."""
    tree = ast.parse(formula, mode="eval")

    def _eval(node: ast.AST) -> float:
        if isinstance(node, ast.Expression):
            return _eval(node.body)
        if isinstance(node, ast.Constant) and isinstance(node.value, (int, float)):
            return float(node.value)
        if isinstance(node, ast.Name):
            if node.id not in params:
                raise ValueError(f"Неизвестный параметр '{node.id}' в формуле")
            return float(params[node.id])
        if isinstance(node, ast.BinOp) and type(node.op) in _BIN_OPS:
            return _BIN_OPS[type(node.op)](_eval(node.left), _eval(node.right))
        if isinstance(node, ast.UnaryOp) and type(node.op) in _UNARY_OPS:
            return _UNARY_OPS[type(node.op)](_eval(node.operand))
        raise ValueError("Недопустимое выражение в формуле")

    result = _eval(tree)
    return Decimal(str(round(result, 4)))


def generate_task_parameters(task: models.ParameterizedTask) -> tuple[dict[str, int], str]:
    """Генерирует случайные значения параметров и подставляет их в шаблон."""
    params: dict[str, int] = {}
    for param in task.parameters:
        low = param.min_value if param.min_value is not None else 0
        high = param.max_value if param.max_value is not None else low + 10
        params[param.name] = random.randint(low, high)

    try:
        rendered = task.template.format(**params)
    except (KeyError, ValueError):
        rendered = task.template

    return params, rendered


def _score_by_errors(
    errors: int,
    max_score: Decimal,
    mode: GradingMode,
    penalty_per_error: Decimal,
) -> tuple[Decimal, bool]:
    if errors == 0:
        return max_score, True
    if mode == GradingMode.partial_credit:
        score = max_score - (penalty_per_error * errors)
        return (score if score > Decimal("0") else Decimal("0")), False
    return Decimal("0"), False


def grade_question(link: models.TestQuestion, answer) -> tuple[Decimal, bool]:
    """Оценивает ответ на один вопрос теста. Возвращает (score, is_correct)."""
    question = link.question
    max_score = Decimal(link.max_score_question)
    penalty = Decimal(link.penalty_per_error or 0)
    mode = link.mode

    if answer is None:
        return Decimal("0"), False

    match question.type:
        case "single_choice":
            correct_ids = {opt.id for opt in question.answer_options if opt.is_correct}
            selected = set(answer.selected_option_ids or [])
            if selected == correct_ids and len(selected) == 1:
                return max_score, True
            return Decimal("0"), False

        case "multiple_choice":
            correct_ids = {opt.id for opt in question.answer_options if opt.is_correct}
            selected = set(answer.selected_option_ids or [])
            errors = len(correct_ids ^ selected)
            return _score_by_errors(errors, max_score, mode, penalty)

        case "text_input":
            if answer.text is None:
                return Decimal("0"), False
            user_val = answer.text.strip().lower()
            correct_vals = {
                opt.value.strip().lower()
                for opt in question.answer_options
                if opt.is_correct
            }
            if user_val in correct_vals:
                return max_score, True
            return Decimal("0"), False

        case "ordering":
            expected = {item.id: item.correct_position for item in question.ordering_items}
            provided = {item.item_id: item.position for item in (answer.ordering or [])}
            errors = sum(
                1
                for item_id, pos in expected.items()
                if provided.get(item_id) != pos
            )
            return _score_by_errors(errors, max_score, mode, penalty)

        case "matching":
            left_items = [i for i in question.matching_items if i.side == MatchingSide.left]
            expected_pairs = {
                (pair.left_item_id, pair.right_item_id)
                for item in left_items
                for pair in item.left_pairs
            }
            provided_pairs = {
                (p.left_item_id, p.right_item_id)
                for p in (answer.matching or [])
            }
            errors = len(expected_pairs ^ provided_pairs)
            return _score_by_errors(errors, max_score, mode, penalty)

        case "parameterized_task":
            task = question.parameterized_task
            if not task or answer.numeric_answer is None or not answer.generated_parameters:
                return Decimal("0"), False
            try:
                expected_val = evaluate_formula(task.answer_formula, answer.generated_parameters)
                user_val = Decimal(str(answer.numeric_answer))
            except (ValueError, InvalidOperation, ZeroDivisionError):
                return Decimal("0"), False
            if abs(expected_val - user_val) <= Decimal("0.01"):
                return max_score, True
            return Decimal("0"), False

    return Decimal("0"), False


def find_next_step(
    db_testing: models.Testing,
    current_step_id: int,
    total_score: Decimal,
) -> models.TestingTest | None:
    """Находит следующий шаг тестирования по набранным баллам."""
    steps_by_id = {step.id: step for step in db_testing.test_links}
    for tr in db_testing.transitions:
        if tr.from_testing_test_id != current_step_id:
            continue
        if total_score >= tr.min_score and (tr.max_score is None or total_score < tr.max_score):
            return steps_by_id.get(tr.to_testing_test_id)
    return None
